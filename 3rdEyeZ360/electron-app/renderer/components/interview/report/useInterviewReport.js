import { useCallback, useEffect, useState } from "react";
import {
  fetchInterviewReport,
  fetchInterviewViolationEvidence,
} from "../../../services/api/interviewerApi";

export function useInterviewReport({ interviewId, initialAssignmentId }) {
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(Boolean(interviewId));
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({});
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState("");
  const [selectedEvidence, setSelectedEvidence] = useState(null);

  const applyReportPayload = useCallback(
    (data) => {
      setReportData(data);
      const list = Array.isArray(data?.candidates) ? data.candidates : [];
      if (initialAssignmentId) {
        setExpanded({ [initialAssignmentId]: true });
      } else if (list.length === 1 && list[0]?.assignment_id) {
        setExpanded({ [list[0].assignment_id]: true });
      }
    },
    [initialAssignmentId],
  );

  const loadReport = useCallback(async () => {
    if (!interviewId) return;
    setLoading(true);
    setError("");
    try {
      const data = (await fetchInterviewReport(interviewId)) || {};
      applyReportPayload(data);
    } catch (fetchError) {
      setReportData(null);
      setError(
        fetchError.response?.data?.detail ||
          fetchError.message ||
          "Interview report could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [interviewId, applyReportPayload]);

  useEffect(() => {
    if (!interviewId) return undefined;
    let cancelled = false;
    fetchInterviewReport(interviewId)
      .then((data) => {
        if (!cancelled) {
          setError("");
          applyReportPayload(data || {});
        }
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setReportData(null);
          setError(
            fetchError.response?.data?.detail ||
              fetchError.message ||
              "Interview report could not be loaded.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [interviewId, applyReportPayload]);

  const toggleExpanded = useCallback((assignmentId) => {
    setExpanded((cur) => ({ ...cur, [assignmentId]: !cur[assignmentId] }));
  }, []);

  const openViolationEvidence = useCallback(async (violation, candidateRow) => {
    const vid = violation?.violation_id || violation?.violationid;
    if (!vid) return;
    setEvidenceOpen(true);
    setEvidenceLoading(true);
    setEvidenceError("");
    setSelectedEvidence({
      ...violation,
      candidate_name: candidateRow?.candidate_name,
    });
    try {
      const data = (await fetchInterviewViolationEvidence(vid)) || {};
      setSelectedEvidence({
        ...violation,
        candidate_name: candidateRow?.candidate_name,
        ...data,
      });
    } catch (fetchError) {
      setEvidenceError(
        fetchError.response?.data?.detail ||
          fetchError.message ||
          "Image proof could not be loaded.",
      );
    } finally {
      setEvidenceLoading(false);
    }
  }, []);

  const closeEvidenceModal = useCallback(() => {
    setEvidenceOpen(false);
    setEvidenceLoading(false);
    setEvidenceError("");
    setSelectedEvidence(null);
  }, []);

  return {
    reportData,
    loading,
    error,
    expanded,
    toggleExpanded,
    loadReport,
    evidenceOpen,
    evidenceLoading,
    evidenceError,
    selectedEvidence,
    openViolationEvidence,
    closeEvidenceModal,
  };
}
