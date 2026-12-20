import { useCallback, useEffect, useState } from "react";
import {
  fetchAssessmentById,
  fetchCandidateProjects,
  fetchSharedReportDetail,
  fetchSharedReports as fetchSharedReportsApi,
  fetchSharedViolationEvidence,
  fetchUpcomingAssessments,
} from "../../../services/api/candidateApi";
import {
  formatApiError,
  getRejectionReason,
  getRequestType,
  isApprovedStatus,
  isPendingRequestStatus,
  isRejectedStatus,
  normalizeRequest,
  toUpper,
} from "../utils/candidateUtils";
import { useCandidateSockets } from "./useCandidateSockets";
import { useCandidateRequestModal } from "./useCandidateRequestModal";

function derivePendingRequestsMap(prev, rows, currentUserId) {
  const next = {};
  for (const item of rows) {
    const assessmentId = item.assessmentid;
    if (!assessmentId) continue;
    const assessmentStatus = toUpper(item.status);
    const existing = prev[assessmentId];
    if (isApprovedStatus(assessmentStatus)) continue;
    if (isRejectedStatus(assessmentStatus)) {
      next[assessmentId] =
        normalizeRequest({
          ...(existing || {}),
          requestid: existing?.requestid || `rejected-${assessmentId}`,
          assessmentid: assessmentId,
          examid: item.examid,
          candidateid: item.candidateid ?? currentUserId ?? null,
          type: existing?.type || getRequestType(item),
          status: "REJECTED",
          reason: existing?.reason || "",
          reviewreason: getRejectionReason(item, existing) || "",
        }) || existing;
      continue;
    }
    if (isPendingRequestStatus(assessmentStatus)) {
      next[assessmentId] =
        normalizeRequest({
          requestid: `derived-${assessmentId}`,
          assessmentid: assessmentId,
          examid: item.examid,
          candidateid: item.candidateid ?? currentUserId ?? null,
          type: getRequestType(item),
          status: "PENDING",
          reason: "",
        }) || existing;
      continue;
    }
    if (
      existing &&
      isPendingRequestStatus(existing.status) &&
      !["ACTIVE", "PAUSED", "COMPLETED", "TERMINATED"].includes(assessmentStatus)
    ) {
      next[assessmentId] = existing;
    }
  }
  return next;
}

export function useCandidateDashboard({ user, accessToken, socket }) {
  const currentUserId = user?.userid ?? user?.user_id ?? null;

  const [assessments, setAssessments] = useState([]);
  const [pendingRequestsByAssessment, setPendingRequestsByAssessment] = useState({});
  const [loading, setLoading] = useState(Boolean(accessToken));
  const [hasResolvedInitialLoad, setHasResolvedInitialLoad] = useState(!accessToken);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState([]);

  const [sharedReports, setSharedReports] = useState([]);
  const [sharedReportsLoading, setSharedReportsLoading] = useState(Boolean(accessToken));
  const [selectedSharedReport, setSelectedSharedReport] = useState(null);
  const [selectedEvidence, setSelectedEvidence] = useState(null);
  const [evidenceLoadingId, setEvidenceLoadingId] = useState("");

  const reconcileAssessment = useCallback(async (item) => {
    if (!item?.assessmentid) return item;
    try {
      const latest = await fetchAssessmentById(item.assessmentid);
      return latest ? { ...item, ...latest } : item;
    } catch (reconcileError) {
      console.warn(`Could not reconcile assessment ${item.assessmentid}:`, reconcileError);
      return item;
    }
  }, []);

  const fetchSharedReports = useCallback(
    async (silent = false) => {
      if (!accessToken) return;
      if (!silent) setSharedReportsLoading(true);
      try {
        const rows = await fetchSharedReportsApi();
        setSharedReports(rows);
      } catch (fetchError) {
        console.error("load shared reports", fetchError);
      } finally {
        if (!silent) setSharedReportsLoading(false);
      }
    },
    [accessToken],
  );

  const fetchAssessments = useCallback(
    async (silent = false) => {
      if (!accessToken) {
        setLoading(false);
        setRefreshing(false);
        setHasResolvedInitialLoad(true);
        return;
      }
      if (!silent) setLoading(true);
      else setRefreshing(true);
      setError("");
      try {
        const baseRows = await fetchUpcomingAssessments();
        const rows = await Promise.all(baseRows.map((item) => reconcileAssessment(item)));
        setAssessments(rows);
        setPendingRequestsByAssessment((prev) =>
          derivePendingRequestsMap(prev, rows, currentUserId),
        );
      } catch (fetchError) {
        console.error("load candidate assessments", fetchError);
        if (!silent) setError(formatApiError(fetchError, "Failed to load your assessments."));
      } finally {
        setHasResolvedInitialLoad(true);
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, currentUserId, reconcileAssessment],
  );

  useEffect(() => {
    let cancelled = false;
    const cleanupOrphanedSession = async () => {
      const electronAPI = window.electronAPI;
      if (!electronAPI || cancelled) return;
      const operations = [
        { name: "stopCapture", execute: () => electronAPI.stopCapture?.() },
        { name: "closeBrowser", execute: () => electronAPI.closeBrowser?.() },
        { name: "disableLockdown", execute: () => electronAPI.disableLockdown?.() },
        { name: "setClosable", execute: () => electronAPI.setClosable?.(true) },
      ];
      for (const operation of operations) {
        if (cancelled) return;
        try {
          const result = await operation.execute();
          if (result && result.success === false) {
            console.warn(`${operation.name} dashboard cleanup was unsuccessful:`, result.error);
          }
        } catch (cleanupError) {
          console.warn(`${operation.name} dashboard safety cleanup failed:`, cleanupError);
        }
      }
    };
    void cleanupOrphanedSession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!accessToken) return undefined;
    let cancelled = false;

    fetchCandidateProjects()
      .then((rows) => {
        if (!cancelled) setProjects(rows);
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      });

    fetchUpcomingAssessments()
      .then((baseRows) => Promise.all(baseRows.map((item) => reconcileAssessment(item))))
      .then((rows) => {
        if (cancelled) return;
        setAssessments(rows);
        setPendingRequestsByAssessment((prev) =>
          derivePendingRequestsMap(prev, rows, currentUserId),
        );
      })
      .catch((fetchError) => {
        if (cancelled) return;
        console.error("load candidate assessments", fetchError);
        setError(formatApiError(fetchError, "Failed to load your assessments."));
      })
      .finally(() => {
        if (cancelled) return;
        setHasResolvedInitialLoad(true);
        setLoading(false);
      });

    fetchSharedReportsApi()
      .then((rows) => {
        if (!cancelled) setSharedReports(rows);
      })
      .catch((fetchError) => {
        if (!cancelled) console.error("load shared reports", fetchError);
      })
      .finally(() => {
        if (!cancelled) setSharedReportsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, currentUserId, reconcileAssessment]);

  useEffect(() => {
    if (!accessToken) return undefined;
    const refreshSharedReports = () => void fetchSharedReports(true);
    const intervalId = window.setInterval(refreshSharedReports, 15000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") refreshSharedReports();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [accessToken, fetchSharedReports]);

  useCandidateSockets({
    socket,
    user,
    setAssessments,
    setPendingRequestsByAssessment,
    setSharedReports,
    fetchAssessments,
    fetchSharedReports,
    reconcileAssessment,
  });

  const requestModal = useCandidateRequestModal({
    currentUserId,
    setPendingRequestsByAssessment,
    setAssessments,
  });

  const openSharedReport = useCallback(async (shareId) => {
    try {
      const detail = await fetchSharedReportDetail(shareId);
      setSelectedSharedReport(detail);
      setSharedReports((current) =>
        current.map((item) =>
          item.share_id === shareId ? { ...item, viewed_at: new Date().toISOString() } : item,
        ),
      );
    } catch (openError) {
      setError(formatApiError(openError, "Shared report could not be opened."));
    }
  }, []);

  const openSharedEvidence = useCallback(
    async (violation) => {
      const shareId = selectedSharedReport?.share_id;
      const violationId = violation?.violation_id || violation?.violationid;
      if (!shareId || !violationId) return;
      setEvidenceLoadingId(violationId);
      try {
        const evidence = await fetchSharedViolationEvidence(shareId, violationId);
        setSelectedEvidence(evidence);
      } catch (openError) {
        setError(formatApiError(openError, "Image proof could not be opened."));
      } finally {
        setEvidenceLoadingId("");
      }
    },
    [selectedSharedReport],
  );

  return {
    assessments,
    pendingRequestsByAssessment,
    loading,
    hasResolvedInitialLoad,
    refreshing,
    error,
    projects,
    sharedReports,
    sharedReportsLoading,
    selectedSharedReport,
    setSelectedSharedReport,
    selectedEvidence,
    setSelectedEvidence,
    evidenceLoadingId,
    fetchAssessments,
    fetchSharedReports,
    openSharedReport,
    openSharedEvidence,
    ...requestModal,
  };
}
