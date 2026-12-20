import { useCallback, useEffect, useState } from "react";
import { fetchCandidateInterviewAssignments } from "../../../services/api/temporaryCandidateApi";

export function useTempDashboardData({ accessToken, socket }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(Boolean(accessToken));
  const [refreshing, setRefreshing] = useState(false);
  const [firstLoadResolved, setFirstLoadResolved] = useState(!accessToken);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(
    async (silent = false) => {
      if (!accessToken) {
        setLoading(false);
        setRefreshing(false);
        setFirstLoadResolved(true);
        return;
      }
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const data = await fetchCandidateInterviewAssignments();
        setRows(data);
        setLoadError("");
      } catch (error) {
        if (!silent) {
          setLoadError(
            error.response?.data?.detail || "Unable to load your interview assignments.",
          );
        }
      } finally {
        setFirstLoadResolved(true);
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    if (!accessToken) return undefined;
    let cancelled = false;
    fetchCandidateInterviewAssignments()
      .then((data) => {
        if (!cancelled) {
          setRows(data);
          setLoadError("");
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError(
            error.response?.data?.detail || "Unable to load your interview assignments.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setFirstLoadResolved(true);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    if (!socket) return undefined;
    const sync = () => void load(true);
    socket.on("interview_assignment_updated", sync);
    socket.on("interview_assignment_created", sync);
    socket.on("interview_started", sync);
    socket.on("interview_control_command", sync);
    socket.on("connect", sync);
    return () => {
      socket.off("interview_assignment_updated", sync);
      socket.off("interview_assignment_created", sync);
      socket.off("interview_started", sync);
      socket.off("interview_control_command", sync);
      socket.off("connect", sync);
    };
  }, [socket, load]);

  return {
    rows,
    loading,
    refreshing,
    firstLoadResolved,
    loadError,
    load,
  };
}
