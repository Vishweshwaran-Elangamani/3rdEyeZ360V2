import { useCallback, useState } from "react";
import {
  dismissViolationReview,
  reviewEntryRequest,
  submitAssessmentAction,
} from "../../../services/api/examinerApi";
import { normalizeStatusKey } from "../utils/examinerUtils";

export function useExaminerCandidateActions({
  socket,
  selectedExamId,
  selectedCandidate,
  setCandidates,
  setSelectedCandidate,
  loadExamById,
  loadCandidates,
  loadReentryRequests,
  loadMonitoringEvents,
  flashActionMsg,
}) {
  const [reasonModal, setReasonModal] = useState(null);
  const [reasonText, setReasonText] = useState("");
  const [reasonWorking, setReasonWorking] = useState(false);

  const [reviewingRequestId, setReviewingRequestId] = useState(null);
  const [requestRejectionModal, setRequestRejectionModal] = useState(null);
  const [requestRejectionReason, setRequestRejectionReason] = useState("");

  const [dismissViolationModal, setDismissViolationModal] = useState(null);
  const [dismissViolationReason, setDismissViolationReason] = useState("False positive");
  const [dismissingViolationId, setDismissingViolationId] = useState(null);

  const requestAction = (assessmentId, action) => {
    if (!assessmentId) return;
    const currentStatus = normalizeStatusKey(selectedCandidate?.status);
    if (action === "pause" && currentStatus !== "ACTIVE") {
      flashActionMsg(
        currentStatus === "PAUSED"
          ? "Assessment is already paused"
          : "Only an active assessment can be paused",
        3500,
      );
      return;
    }
    if (action === "resume" && currentStatus !== "PAUSED") {
      flashActionMsg(
        currentStatus === "ACTIVE"
          ? "Assessment is already active"
          : "Only a paused assessment can be resumed",
        3500,
      );
      return;
    }
    if (action === "terminate" && ["TERMINATED", "COMPLETED", "LOCKED"].includes(currentStatus)) {
      flashActionMsg("Finalized assessment cannot be modified", 3500);
      return;
    }
    setReasonText("");
    setReasonModal({ assessmentid: assessmentId, action });
  };

  const performAction = async () => {
    if (!reasonModal) return;
    const { assessmentid, action } = reasonModal;
    const reason = reasonText.trim();
    const requiredConfirmation = ["pause", "resume", "terminate"].includes(action) ? action : null;
    if (!reason) return;
    if (requiredConfirmation && reason.toLowerCase() !== requiredConfirmation) return;

    setReasonWorking(true);
    try {
      await submitAssessmentAction(assessmentid, action, reason);
      if (socket) {
        socket.emit("examiner_control", {
          exam_id: selectedExamId,
          examid: selectedExamId,
          assessment_id: assessmentid,
          assessmentid,
          candidate_id: selectedCandidate?.candidateid,
          candidateid: selectedCandidate?.candidateid,
          action,
          status: action === "terminate" ? "TERMINATED" : undefined,
        });
      }
      flashActionMsg(`${action.charAt(0).toUpperCase() + action.slice(1)} applied`, 3000);
      await loadCandidates(selectedExamId);
      if (selectedCandidate?.candidateid) {
        await loadMonitoringEvents(selectedCandidate.candidateid, selectedExamId);
      }
      await loadExamById(selectedExamId);
      await loadReentryRequests(selectedExamId);
      setReasonModal(null);
      setReasonText("");
    } catch (error) {
      flashActionMsg(`Action failed: ${error.response?.data?.detail || error.message}`, 4000);
    } finally {
      setReasonWorking(false);
    }
  };

  const dismissViolation = useCallback(async () => {
    const violation = dismissViolationModal;
    const violationId = String(violation?.violationid ?? violation?.violation_id ?? "").trim();
    const trimmedReason = String(dismissViolationReason || "").trim();
    if (!violationId || !trimmedReason) return;

    setDismissingViolationId(violationId);
    try {
      const { assessment } = await dismissViolationReview(violationId, trimmedReason);
      if (assessment?.assessmentid) {
        setCandidates((current) =>
          current.map((item) =>
            item.assessmentid === assessment.assessmentid
              ? {
                  ...item,
                  ...assessment,
                  candidatename: item.candidatename,
                  candidateemail: item.candidateemail,
                }
              : item,
          ),
        );
        setSelectedCandidate((current) =>
          current?.assessmentid === assessment.assessmentid
            ? {
                ...current,
                ...assessment,
                candidatename: current.candidatename,
                candidateemail: current.candidateemail,
              }
            : current,
        );
      }
      if (selectedCandidate?.candidateid && selectedExamId) {
        await loadMonitoringEvents(selectedCandidate.candidateid, selectedExamId);
      }
      setDismissViolationModal(null);
      setDismissViolationReason("False positive");
      flashActionMsg("Violation dismissed and candidate count updated", 4000);
    } catch (error) {
      const detail =
        error?.response?.data?.detail ||
        error?.response?.data?.message ||
        error?.message ||
        "Violation could not be dismissed";
      flashActionMsg(detail, 4500);
    } finally {
      setDismissingViolationId(null);
    }
  }, [
    dismissViolationModal,
    dismissViolationReason,
    flashActionMsg,
    loadMonitoringEvents,
    selectedCandidate,
    selectedExamId,
    setCandidates,
    setSelectedCandidate,
  ]);

  const handleReentryReview = async (request, approve, suppliedReason = "") => {
    const requestId = request?.requestid;
    if (!requestId) return;

    if (!approve && !suppliedReason.trim()) {
      setRequestRejectionReason("");
      setRequestRejectionModal(request);
      return;
    }

    const decision = approve ? "APPROVED" : "REJECTED";
    const rejectionReason = approve ? "" : suppliedReason.trim();
    setReviewingRequestId(requestId);

    try {
      await reviewEntryRequest(requestId, decision, approve ? undefined : rejectionReason);
      if (socket) {
        const isLateEntry = request?.type === "LATEENTRY" || request?.type === "LATE_ENTRY";
        const nextStatus = approve
          ? isLateEntry
            ? "LATEENTRY_APPROVED"
            : "REENTRY_APPROVED"
          : isLateEntry
            ? "LATEENTRY_REJECTED"
            : "REENTRY_REJECTED";

        socket.emit("reentry_decision", {
          request_id: requestId,
          requestid: requestId,
          assessment_id: request?.assessmentid,
          assessmentid: request?.assessmentid,
          candidate_id: request?.candidateid,
          candidateid: request?.candidateid,
          approved: approve,
          exam_id: selectedExamId,
          examid: selectedExamId,
          decision,
          type: request?.type,
          next_status: nextStatus,
        });
      }

      await Promise.all([
        loadReentryRequests(selectedExamId),
        loadCandidates(selectedExamId),
        loadExamById(selectedExamId),
      ]);

      if (!approve) {
        setRequestRejectionModal(null);
        setRequestRejectionReason("");
      }
      flashActionMsg(approve ? "Request approved" : "Request rejected", 3000);
    } catch (error) {
      console.error(error);
      flashActionMsg(`${error.response?.data?.detail || error.message}`, 4000);
    } finally {
      setReviewingRequestId(null);
    }
  };

  return {
    reasonModal,
    setReasonModal,
    reasonText,
    setReasonText,
    reasonWorking,
    requestAction,
    performAction,
    reviewingRequestId,
    requestRejectionModal,
    setRequestRejectionModal,
    requestRejectionReason,
    setRequestRejectionReason,
    handleReentryReview,
    dismissViolationModal,
    setDismissViolationModal,
    dismissViolationReason,
    setDismissViolationReason,
    dismissingViolationId,
    dismissViolation,
  };
}
