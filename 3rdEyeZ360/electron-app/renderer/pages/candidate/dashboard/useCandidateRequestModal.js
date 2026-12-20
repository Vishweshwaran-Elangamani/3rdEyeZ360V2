import { useState } from "react";
import { submitPermissionRequestApi } from "../../../services/api/candidateApi";
import { formatApiError, getRequestType, normalizeRequest } from "../utils/candidateUtils";

export function useCandidateRequestModal({
  currentUserId,
  setPendingRequestsByAssessment,
  setAssessments,
}) {
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [selectedExamForRequest, setSelectedExamForRequest] = useState(null);
  const [requestReason, setRequestReason] = useState("");
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [submitRequestError, setSubmitRequestError] = useState("");

  const openRequestModal = (exam) => {
    setSelectedExamForRequest(exam);
    setRequestReason("");
    setSubmitRequestError("");
    setRequestModalOpen(true);
  };

  const resetRequestModalState = () => {
    setRequestModalOpen(false);
    setSelectedExamForRequest(null);
    setRequestReason("");
    setSubmitRequestError("");
  };

  const closeRequestModal = () => {
    if (submittingRequest) return;
    resetRequestModalState();
  };

  const markRequestPendingLocally = (exam, requestType, requestedStatus, reason, created) => {
    setPendingRequestsByAssessment((prev) => ({
      ...prev,
      [exam.assessmentid]:
        created ??
        normalizeRequest({
          requestid: `existing-${exam.assessmentid}`,
          assessmentid: exam.assessmentid,
          examid: exam.examid,
          candidateid: exam.candidateid ?? currentUserId ?? null,
          type: requestType,
          status: "PENDING",
          reason,
        }),
    }));
    setAssessments((prev) =>
      prev.map((item) =>
        item.assessmentid === exam.assessmentid
          ? { ...item, status: requestedStatus, assessmentstatus: requestedStatus }
          : item,
      ),
    );
    resetRequestModalState();
  };

  const submitPermissionRequest = async () => {
    if (!selectedExamForRequest) return;
    const reason = requestReason.trim();
    if (!reason) {
      setSubmitRequestError("Reason is required.");
      return;
    }
    setSubmittingRequest(true);
    setSubmitRequestError("");
    const requestType = getRequestType(selectedExamForRequest);
    const requestedStatus = requestType === "REENTRY" ? "REENTRYREQUESTED" : "LATEENTRYREQUESTED";
    try {
      const res = await submitPermissionRequestApi({
        assessmentid: selectedExamForRequest.assessmentid,
        examid: selectedExamForRequest.examid,
        type: requestType,
        reason,
      });
      if (res.status >= 200 && res.status < 300) {
        markRequestPendingLocally(
          selectedExamForRequest,
          requestType,
          requestedStatus,
          reason,
          normalizeRequest(res.data),
        );
        return;
      }
      const detail = res?.data?.detail;
      const serverMessage =
        typeof detail === "string" && detail.trim()
          ? detail
          : "Failed to submit permission request.";
      if (
        res.status === 409 ||
        serverMessage.toLowerCase().includes("already requested") ||
        serverMessage.toLowerCase().includes("pending request already exists")
      ) {
        markRequestPendingLocally(selectedExamForRequest, requestType, requestedStatus, reason);
        return;
      }
      setSubmitRequestError(serverMessage);
    } catch (submitError) {
      const apiMessage = formatApiError(submitError, "Failed to submit permission request.");
      if (
        apiMessage.toLowerCase().includes("already requested") ||
        apiMessage.toLowerCase().includes("pending request already exists")
      ) {
        markRequestPendingLocally(selectedExamForRequest, requestType, requestedStatus, reason);
        return;
      }
      setSubmitRequestError(apiMessage);
    } finally {
      setSubmittingRequest(false);
    }
  };

  return {
    requestModalOpen,
    selectedExamForRequest,
    requestReason,
    setRequestReason,
    submittingRequest,
    submitRequestError,
    openRequestModal,
    closeRequestModal,
    submitPermissionRequest,
  };
}
