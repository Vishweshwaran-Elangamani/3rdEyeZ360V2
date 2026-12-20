import { useCallback, useEffect, useState } from "react";
import {
  fetchMyInterviews,
  fetchTodayInterviewSchedule,
} from "../../../services/api/interviewerApi";

export function useInterviewerDashboard({ accessToken, socket, tab }) {
  const [items, setItems] = useState([]);
  const [today, setToday] = useState([]);
  const [loading, setLoading] = useState(Boolean(accessToken));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadInterviews = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError("");
    try {
      const data = await fetchMyInterviews();
      setItems(data);
    } catch (fetchError) {
      setError(fetchError.response?.data?.detail || "Unable to load your interviews.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadToday = useCallback(async () => {
    try {
      const data = await fetchTodayInterviewSchedule();
      setToday(data);
    } catch (fetchError) {
      setError(fetchError.response?.data?.detail || "Unable to load today's schedule.");
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return undefined;
    let cancelled = false;
    fetchMyInterviews()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(fetchError.response?.data?.detail || "Unable to load your interviews.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    fetchTodayInterviewSchedule()
      .then((data) => {
        if (!cancelled) setToday(data);
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(fetchError.response?.data?.detail || "Unable to load today's schedule.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    if (tab !== "today" || !accessToken) return undefined;
    let cancelled = false;
    fetchTodayInterviewSchedule()
      .then((data) => {
        if (!cancelled) setToday(data);
      })
      .catch((fetchError) => {
        if (!cancelled) {
          setError(fetchError.response?.data?.detail || "Unable to load today's schedule.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tab, accessToken]);

  useEffect(() => {
    if (!socket) return undefined;
    const syncDashboard = () => {
      void loadInterviews(true);
      void loadToday();
    };
    socket.on("interview_assignment_updated", syncDashboard);
    socket.on("interview_assignment_created", syncDashboard);
    socket.on("interview_status_updated", syncDashboard);
    socket.on("connect", syncDashboard);
    return () => {
      socket.off("interview_assignment_updated", syncDashboard);
      socket.off("interview_assignment_created", syncDashboard);
      socket.off("interview_status_updated", syncDashboard);
      socket.off("connect", syncDashboard);
    };
  }, [socket, loadInterviews, loadToday]);

  return {
    items,
    today,
    loading,
    refreshing,
    error,
    loadInterviews,
    loadToday,
  };
}
