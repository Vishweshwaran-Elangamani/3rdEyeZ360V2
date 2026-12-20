import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useAuthStore from "../../../store/authStore";
import { useSocket } from "../../../hooks/useSocket";
import {
  fetchInterviewMonitorData,
  fetchInterviewViolationEvidence,
  reviewInterviewViolation,
  submitThresholdDecision,
} from "../../../services/api/interviewerApi";

const pick = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

export function useInterviewMonitor(assignmentId) {
  const { accessToken, user } = useAuthStore();
  const socket = useSocket(accessToken);

  const [scopedData, setScopedData] = useState({ assignmentId: null, value: null });
  const [scopedError, setScopedError] = useState({ assignmentId: null, value: "" });
  const [scopedImages, setScopedImages] = useState({ assignmentId: null, map: {} });
  const [scopedLoadingImages, setScopedLoadingImages] = useState({ assignmentId: null, map: {} });
  const [scopedRejectViolation, setScopedRejectViolation] = useState({
    assignmentId: null,
    value: null,
  });
  const [busy, setBusy] = useState("");
  const [rejectReason, setRejectReason] = useState("False positive");
  const attemptedImagesRef = useRef(new Set());

  const data = scopedData.assignmentId === assignmentId ? scopedData.value : null;
  const error = scopedError.assignmentId === assignmentId ? scopedError.value : "";
  const images = useMemo(
    () => (scopedImages.assignmentId === assignmentId ? scopedImages.map : {}),
    [scopedImages, assignmentId],
  );
  const loadingImages = useMemo(
    () => (scopedLoadingImages.assignmentId === assignmentId ? scopedLoadingImages.map : {}),
    [scopedLoadingImages, assignmentId],
  );
  const rejectModalViolation =
    scopedRejectViolation.assignmentId === assignmentId ? scopedRejectViolation.value : null;

  const setData = useCallback(
    (updater) => {
      setScopedData((prev) => {
        const current = prev.assignmentId === assignmentId ? prev.value : null;
        const next = typeof updater === "function" ? updater(current) : updater;
        return { assignmentId, value: next };
      });
    },
    [assignmentId],
  );

  const setError = useCallback(
    (value) => {
      setScopedError({ assignmentId, value });
    },
    [assignmentId],
  );

  const setRejectModalViolation = useCallback(
    (value) => {
      setScopedRejectViolation({ assignmentId, value });
    },
    [assignmentId],
  );

  const load = useCallback(async () => {
    if (!assignmentId) return;
    try {
      const responseData = await fetchInterviewMonitorData(assignmentId);
      setScopedData({ assignmentId, value: responseData });
      setScopedError({ assignmentId, value: "" });
    } catch (fetchError) {
      setScopedError({
        assignmentId,
        value: fetchError.response?.data?.detail || fetchError.message,
      });
    }
  }, [assignmentId]);

  useEffect(() => {
    if (!assignmentId) return undefined;
    const initial = window.setTimeout(() => void load(), 0);
    const intervalId = window.setInterval(() => void load(), 3000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(intervalId);
    };
  }, [assignmentId, load]);

  const assessment = data?.assessment || {};
  const exam = data?.exam || {};
  const assignment = data?.assignment || {};
  const interview = data?.interview || {};
  const candidate = data?.candidate || {};
  const violations = useMemo(
    () => (Array.isArray(data?.violations) ? data.violations : []),
    [data],
  );
  const warnings = useMemo(
    () => (Array.isArray(data?.warnings) ? data.warnings : []),
    [data],
  );

  const examId = pick(exam.examid, exam.exam_id, assignmentId ? `INTEX-${assignmentId}` : "");
  const assessmentId = pick(
    assessment.assessmentid,
    assessment.assessment_id,
    assignmentId ? `INTASM-${assignmentId}` : "",
  );
  const candidateId = pick(candidate.userid, candidate.user_id, assignment?.candidate_id);
  const candidateName = pick(candidate.name, candidate.full_name, candidate.email, candidateId);
  const interviewerId = pick(user?.userid, user?.user_id, assignment?.interviewer_id);

  useEffect(() => {
    if (!socket || !examId) return undefined;
    const onExamUpdated = (payload) => {
      const updated = payload?.exam || payload;
      const updatedId = updated?.examid || updated?.exam_id;
      if (!updatedId || String(updatedId) !== String(examId)) return;
      setData((previous) =>
        previous ? { ...previous, exam: { ...(previous.exam || {}), ...updated } } : previous,
      );
    };
    socket.on("exam_updated", onExamUpdated);
    return () => {
      socket.off("exam_updated", onExamUpdated);
    };
  }, [socket, examId, setData]);

  const vcount = Number(
    pick(
      assessment.violationcount,
      assessment.violation_count,
      violations.filter(
        (v) => String(v.review_status || v.reviewstatus).toUpperCase() !== "REJECTED",
      ).length,
      0,
    ),
  );
  const wcount = Number(
    pick(assessment.warningcount, assessment.warning_count, warnings.length, 0),
  );
  const threshold = Number(
    pick(
      assessment.violationthreshold,
      assessment.violation_threshold,
      exam.violationthreshold,
      exam.violation_threshold,
      0,
    ),
  );
  const pending = Boolean(
    pick(
      assessment.interviewthresholdreviewpending,
      assessment.interview_threshold_review_pending,
      false,
    ),
  );
  const pendingReviewCount = useMemo(
    () =>
      violations.filter((v) => {
        const rs = String(pick(v.reviewstatus, v.review_status, "PENDING")).toUpperCase();
        return rs !== "ACCEPTED" && rs !== "REJECTED";
      }).length,
    [violations],
  );

  const getImage = useCallback(
    async (violation, { force = false } = {}) => {
      const id = violation.violationid || violation.violation_id;
      if (!id || !assignmentId) return;
      const cacheKey = `${assignmentId}:${id}`;
      if (!force && attemptedImagesRef.current.has(cacheKey)) return;
      attemptedImagesRef.current.add(cacheKey);

      setScopedLoadingImages((prev) => ({
        assignmentId,
        map: { ...(prev.assignmentId === assignmentId ? prev.map : {}), [id]: true },
      }));
      try {
        const evidence = await fetchInterviewViolationEvidence(id);
        const src = pick(
          evidence?.data_url,
          evidence?.dataurl,
          evidence?.image_url,
          evidence?.imageurl,
        );
        setScopedImages((prev) => ({
          assignmentId,
          map: { ...(prev.assignmentId === assignmentId ? prev.map : {}), [id]: src || "" },
        }));
      } catch (imgError) {
        console.warn("Unable to load interview violation evidence:", imgError);
        setScopedImages((prev) => ({
          assignmentId,
          map: { ...(prev.assignmentId === assignmentId ? prev.map : {}), [id]: "" },
        }));
      } finally {
        setScopedLoadingImages((prev) => ({
          assignmentId,
          map: { ...(prev.assignmentId === assignmentId ? prev.map : {}), [id]: false },
        }));
      }
    },
    [assignmentId],
  );

  useEffect(() => {
    if (!assignmentId) return;
    violations
      .filter((v) =>
        pick(v.evidenceavailable, v.evidence_available, v.evidenceobject, v.evidence_object, false),
      )
      .slice(0, 30)
      .forEach((v) => {
        void getImage(v);
      });
  }, [assignmentId, violations, getImage]);

  const review = useCallback(
    async (violation, status, suppliedReason = "") => {
      const id = violation.violationid || violation.violation_id;
      if (!id) return;
      if (status === "REJECTED" && !suppliedReason.trim()) {
        setRejectReason("False positive");
        setRejectModalViolation(violation);
        return;
      }
      setBusy(id + status);
      try {
        await reviewInterviewViolation(id, { status, reason: suppliedReason.trim() });
        setRejectModalViolation(null);
        await load();
      } catch (reviewError) {
        setError(reviewError.response?.data?.detail || reviewError.message);
      } finally {
        setBusy("");
      }
    },
    [load, setError, setRejectModalViolation],
  );

  const decide = useCallback(
    async (decision) => {
      if (!assignmentId) return;
      setBusy(decision);
      try {
        await submitThresholdDecision(assignmentId, decision);
        await load();
      } catch (decideError) {
        setError(decideError.response?.data?.detail || decideError.message);
      } finally {
        setBusy("");
      }
    },
    [assignmentId, load, setError],
  );

  const retryImage = useCallback((v) => getImage(v, { force: true }), [getImage]);

  return {
    socket,
    data,
    setData,
    error,
    setError,
    busy,
    images,
    loadingImages,
    retryImage,
    assessment,
    exam,
    assignment,
    interview,
    candidate,
    violations,
    warnings,
    examId,
    assessmentId,
    candidateId,
    candidateName,
    interviewerId,
    vcount,
    wcount,
    threshold,
    pending,
    pendingReviewCount,
    review,
    decide,
    load,
    rejectModalViolation,
    setRejectModalViolation,
    rejectReason,
    setRejectReason,
  };
}
