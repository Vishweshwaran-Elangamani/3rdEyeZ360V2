import { useCallback, useEffect, useMemo, useState } from "react";
import {
  assignInterviewCandidates,
  fetchEligibleInterviewCandidates,
  fetchInterviewCandidates,
  fetchProjectTemporaryCandidates,
} from "../../../services/api/interviewerApi";
import { ALL_PROJECTS_ID, flattenEligibleCandidates } from "./interviewCandidateUtils";

async function loadCandidatesBundle({ interviewId, isProjectScoped, projectId }) {
  const rawAssigned = await fetchInterviewCandidates(interviewId);
  const assignedRows = Array.isArray(rawAssigned) ? rawAssigned : rawAssigned?.candidates || [];

  if (assignedRows.length > 0) {
    return { assignedRows, eligibleUsers: [] };
  }

  try {
    if (isProjectScoped) {
      const scoped = await fetchProjectTemporaryCandidates(projectId);
      const eligibleUsers = Array.isArray(scoped) ? scoped : scoped?.users || [];
      return { assignedRows, eligibleUsers };
    }
    const globalData = await fetchEligibleInterviewCandidates();
    return { assignedRows, eligibleUsers: flattenEligibleCandidates(globalData) };
  } catch (eligibleError) {
    console.warn("Unable to load eligible temporary candidates:", eligibleError);
    return { assignedRows, eligibleUsers: [] };
  }
}

export function useInterviewCandidatesData({ interview, socket }) {
  const interviewId = interview?.interview_id;
  const projectId = String(interview?.project_id || "").trim();
  const isProjectScoped =
    Boolean(projectId) && projectId.toUpperCase() !== ALL_PROJECTS_ID && !interview?.is_global;
  const projectLabel = interview?.project_name || (isProjectScoped ? projectId : "All Projects");

  const [rows, setRows] = useState([]);
  const [users, setUsers] = useState([]);
  const [chosen, setChosen] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [opened, setOpened] = useState(null);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!interviewId) return;
      if (!silent) setLoading(true);
      setError("");
      try {
        const { assignedRows, eligibleUsers } = await loadCandidatesBundle({
          interviewId,
          isProjectScoped,
          projectId,
        });
        setRows(assignedRows);
        setUsers(eligibleUsers);
        if (assignedRows.length > 0) setChosen([]);
      } catch (fetchError) {
        setError(fetchError.response?.data?.detail || "Unable to load interview candidates.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [interviewId, isProjectScoped, projectId],
  );

  useEffect(() => {
    if (!interviewId) return undefined;
    let cancelled = false;

    loadCandidatesBundle({ interviewId, isProjectScoped, projectId })
      .then(({ assignedRows, eligibleUsers }) => {
        if (cancelled) return;
        setError("");
        setRows(assignedRows);
        setUsers(eligibleUsers);
        if (assignedRows.length > 0) setChosen([]);
      })
      .catch((fetchError) => {
        if (cancelled) return;
        setError(fetchError.response?.data?.detail || "Unable to load interview candidates.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [interviewId, isProjectScoped, projectId]);

  useEffect(() => {
    if (!socket || !interviewId) return undefined;

    const handleAssignmentUpdate = (payload) => {
      if (!payload?.assignment_id) return;
      if (payload.interview_id && String(payload.interview_id) !== String(interviewId)) {
        return;
      }

      setRows((prev) => {
        const idx = prev.findIndex((item) => item.assignment_id === payload.assignment_id);
        if (idx >= 0) {
          return prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  ...payload,
                  candidate: payload.candidate || item.candidate,
                }
              : item,
          );
        }
        return [payload, ...prev];
      });

      setOpened((current) =>
        current && current.assignment_id === payload.assignment_id
          ? {
              ...current,
              ...payload,
              candidate: payload.candidate || current.candidate,
            }
          : current,
      );
    };

    const handleReconnect = () => {
      void load({ silent: true });
    };

    socket.on("interview_assignment_updated", handleAssignmentUpdate);
    socket.on("interview_assignment_created", handleAssignmentUpdate);
    socket.on("interview_status_updated", handleAssignmentUpdate);
    socket.on("connect", handleReconnect);

    return () => {
      socket.off("interview_assignment_updated", handleAssignmentUpdate);
      socket.off("interview_assignment_created", handleAssignmentUpdate);
      socket.off("interview_status_updated", handleAssignmentUpdate);
      socket.off("connect", handleReconnect);
    };
  }, [socket, interviewId, load]);

  const assignedIds = useMemo(() => new Set(rows.map((x) => x.candidate_id)), [rows]);
  const available = useMemo(
    () => users.filter((x) => !assignedIds.has(x.user_id || x.userid)),
    [users, assignedIds],
  );

  const assign = async () => {
    if (!chosen.length || !interviewId) return;
    setSaving(true);
    setError("");
    try {
      await assignInterviewCandidates(interviewId, chosen);
      setChosen([]);
      await load();
    } catch (assignError) {
      setError(assignError.response?.data?.detail || "Candidate assignment failed.");
    } finally {
      setSaving(false);
    }
  };

  return {
    isProjectScoped,
    projectLabel,
    rows,
    available,
    chosen,
    setChosen,
    loading,
    saving,
    error,
    setError,
    opened,
    setOpened,
    load,
    assign,
  };
}
