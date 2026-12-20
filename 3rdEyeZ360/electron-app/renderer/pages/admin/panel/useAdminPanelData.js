import { useCallback, useEffect, useState } from "react";
import {
  fetchAdminAuditLogs,
  fetchAdminExams,
  fetchAdminStats,
  fetchUsersByRole,
  sendUserPasswordEmail,
  toggleAdminUserStatus,
} from "../../../services/api/adminApi";
import { extractErrorMessage, normalizeExam } from "../utils/adminUtils";

export function roleForTab(selectedTab) {
  if (selectedTab === "Examiners") return "Examiner";
  if (selectedTab === "Interviewers") return "Interviewer";
  if (selectedTab === "Temporary Candidates") return "TemporaryCandidate";
  return "Candidate";
}

export function userLabelForTab(selectedTab) {
  return selectedTab === "Temporary Candidates" ? "Temporary Candidate" : roleForTab(selectedTab);
}

export function useAdminPanelData({ accessToken, tab }) {
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [exams, setExams] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [rowMessage, setRowMessage] = useState("");
  const [sendingEmailFor, setSendingEmailFor] = useState("");

  const loadStats = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await fetchAdminStats();
      setStats(data);
    } catch (error) {
      console.error("Failed to load stats", error?.response?.data || error.message);
      setStats({
        total_candidates: 0,
        total_examiners: 0,
        active_assessments: 0,
        total_exams: 0,
      });
    }
  }, [accessToken]);

  const loadUsers = useCallback(
    async (role) => {
      if (!accessToken) return;
      try {
        const data = await fetchUsersByRole(role);
        setUsers(data);
        await loadStats();
      } catch (error) {
        console.error("Failed to load users", error?.response?.data || error.message);
        setUsers([]);
      }
    },
    [accessToken, loadStats],
  );

  const loadExams = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await fetchAdminExams();
      setExams(data.map(normalizeExam).filter(Boolean));
    } catch (error) {
      console.error("Failed to load exams", error?.response?.data || error.message);
      setExams([]);
    }
  }, [accessToken]);

  const loadAuditLogs = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await fetchAdminAuditLogs();
      setAuditLogs(data);
    } catch (error) {
      console.error("Failed to load audit logs", error?.response?.data || error.message);
      setAuditLogs([]);
    }
  }, [accessToken]);

  const refreshCurrentTab = useCallback(async () => {
    if (!accessToken) return;
    if (tab === "Dashboard") {
      await loadStats();
      await loadExams();
      await loadAuditLogs();
      return;
    }
    if (tab === "Candidates") {
      await loadUsers("Candidate");
      return;
    }
    if (tab === "Examiners") {
      await loadUsers("Examiner");
      return;
    }
    if (tab === "Interviewers") {
      await loadUsers("Interviewer");
      return;
    }
    if (tab === "Temporary Candidates") {
      await loadUsers("TemporaryCandidate");
      return;
    }
    if (tab === "Project Management") return;
    if (tab === "Exams") {
      await loadExams();
      await loadStats();
      return;
    }
    if (tab === "Audit Logs") {
      await loadAuditLogs();
      await loadStats();
    }
  }, [accessToken, tab, loadStats, loadUsers, loadExams, loadAuditLogs]);

  useEffect(() => {
    if (!accessToken) return undefined;
    const kickOff = window.setTimeout(() => {
      void loadStats();
    }, 0);
    return () => window.clearTimeout(kickOff);
  }, [accessToken, loadStats]);

  useEffect(() => {
    if (!accessToken) return undefined;
    const initial = window.setTimeout(() => {
      void refreshCurrentTab();
    }, 0);
    const interval = window.setInterval(() => {
      void refreshCurrentTab();
    }, 4000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [accessToken, refreshCurrentTab]);

  const toggleUserStatus = useCallback(
    async (userId, currentStatus) => {
      const action = currentStatus === "Active" ? "disable" : "enable";
      try {
        await toggleAdminUserStatus(userId, action);
        setUsers((prev) =>
          prev.map((u) =>
            u.user_id === userId || u.userid === userId
              ? { ...u, status: action === "disable" ? "Disabled" : "Active" }
              : u,
          ),
        );
        await loadStats();
      } catch (error) {
        console.error("Failed to change user status", error?.response?.data || error.message);
        setRowMessage(extractErrorMessage(error, "Failed to change user status"));
        window.setTimeout(() => setRowMessage(""), 3000);
      }
    },
    [loadStats],
  );

  const resendPasswordEmail = useCallback(async (userId) => {
    if (!userId) return;
    setRowMessage("");
    setSendingEmailFor(userId);
    try {
      const data = await sendUserPasswordEmail(userId);
      setRowMessage(data?.message || "Password setup email sent successfully.");
    } catch (error) {
      console.error("Failed to resend password email", error?.response?.data || error.message);
      setRowMessage(extractErrorMessage(error, "Failed to send password setup email."));
    } finally {
      setSendingEmailFor("");
      window.setTimeout(() => setRowMessage(""), 3000);
    }
  }, []);

  return {
    stats,
    users,
    exams,
    auditLogs,
    rowMessage,
    sendingEmailFor,
    loadStats,
    loadUsers,
    toggleUserStatus,
    resendPasswordEmail,
  };
}
