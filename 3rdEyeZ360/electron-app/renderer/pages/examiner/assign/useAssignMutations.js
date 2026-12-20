import { useState } from "react";
import {
  assignBulkCandidates,
  assignSingleCandidate,
  removeBulkCandidates,
  removeSingleCandidate,
} from "../../../services/api/examinerApi";

function extractRemovalError(requestError) {
  const responseData = requestError?.response?.data;
  if (typeof responseData?.detail === "string") return responseData.detail;
  if (Array.isArray(responseData?.detail)) {
    return responseData.detail.map((item) => item?.msg || String(item)).join(", ");
  }
  if (typeof responseData?.message === "string") return responseData.message;
  return requestError?.message || "Failed to remove candidate.";
}

export function useAssignMutations({
  examId,
  maxCandidates,
  assigned,
  assignmentLimitReached,
  selectedCandidateIds,
  selectedRemovalIds,
  bulkOperationRef,
  setAssigned,
  setSelectedCandidateIds,
  setSelectedRemovalIds,
  setError,
  loadData,
  showResultModal,
}) {
  const [savingCandidateId, setSavingCandidateId] = useState(null);
  const [bulkAssigning, setBulkAssigning] = useState(false);
  const [bulkRemoving, setBulkRemoving] = useState(false);
  const [showBulkRemoveConfirm, setShowBulkRemoveConfirm] = useState(false);
  const [showBulkAssignConfirm, setShowBulkAssignConfirm] = useState(false);
  const [candidateToRemove, setCandidateToRemove] = useState(null);

  const removeSelectedCandidates = async () => {
    if (!examId || bulkRemoving || selectedRemovalIds.length === 0) return;
    setBulkRemoving(true);
    bulkOperationRef.current = true;
    setError("");
    try {
      const data = await removeBulkCandidates(examId, selectedRemovalIds);
      const removedIds = data.removed_candidate_ids || [];
      setAssigned((previous) =>
        previous.filter(
          (id) => !removedIds.some((removedId) => String(removedId) === String(id)),
        ),
      );
      setSelectedRemovalIds([]);
      setShowBulkRemoveConfirm(false);
      const emailFailures = data.email_failures?.length || 0;
      const failed = data.failed?.length || 0;
      showResultModal(
        failed || emailFailures
          ? `${removedIds.length} candidate(s) removed. ${failed} removal(s) and ${emailFailures} email(s) need attention.`
          : `${removedIds.length} candidate(s) removed successfully.`,
        failed ? "error" : "success",
      );
      await loadData({ silent: true });
    } catch (requestError) {
      console.error("Bulk candidate removal failed", requestError);
      setShowBulkRemoveConfirm(false);
      showResultModal(
        requestError?.response?.data?.detail ||
          requestError?.message ||
          "Failed to remove selected candidates.",
        "error",
      );
    } finally {
      setBulkRemoving(false);
      window.setTimeout(() => {
        bulkOperationRef.current = false;
      }, 300);
    }
  };

  const assignSelectedCandidates = async () => {
    if (!examId || bulkAssigning || selectedCandidateIds.length === 0) return;
    setBulkAssigning(true);
    bulkOperationRef.current = true;
    setError("");
    try {
      const data = await assignBulkCandidates(examId, selectedCandidateIds);
      const assignedIds = data.assigned_candidate_ids || [];
      setAssigned((previous) => Array.from(new Set([...previous, ...assignedIds])));
      setSelectedCandidateIds([]);
      setShowBulkAssignConfirm(false);
      const emailFailures = data.email_failures?.length || 0;
      showResultModal(
        emailFailures
          ? `${assignedIds.length} candidate(s) assigned. ${emailFailures} assignment email(s) could not be sent.`
          : `${assignedIds.length} candidate(s) assigned successfully.`,
        "success",
      );
      await loadData({ silent: true });
    } catch (requestError) {
      console.error("Bulk candidate assignment failed", requestError);
      setShowBulkAssignConfirm(false);
      showResultModal(
        requestError?.response?.data?.detail ||
          requestError?.message ||
          "Failed to assign selected candidates.",
        "error",
      );
    } finally {
      setBulkAssigning(false);
      window.setTimeout(() => {
        bulkOperationRef.current = false;
      }, 300);
    }
  };

  const assignCandidate = async (candidateId) => {
    if (!candidateId || !examId || savingCandidateId) return;
    if (assignmentLimitReached) {
      showResultModal(
        `A maximum of ${maxCandidates} candidates can be assigned to an exam.`,
        "error",
      );
      return;
    }
    setSavingCandidateId(candidateId);
    setError("");
    try {
      const data = await assignSingleCandidate(examId, candidateId);
      setAssigned((previous) =>
        previous.includes(candidateId) ? previous : [...previous, candidateId],
      );
      const assignment = data?.assessment || data;
      if (assignment?.assessmentid || assignment?.assessment_id) {
        window.dispatchEvent(new CustomEvent("assessment-created", { detail: assignment }));
      }
      showResultModal("Candidate assigned successfully.", "success");
    } catch (requestError) {
      console.error("Candidate assignment failed", requestError);
      showResultModal(
        requestError?.response?.data?.detail ||
          requestError?.message ||
          "Failed to assign candidate.",
        "error",
      );
    } finally {
      setSavingCandidateId(null);
    }
  };

  const confirmRemoveCandidate = async () => {
    const candidateId = candidateToRemove?.user_id;
    if (!candidateId || !examId || savingCandidateId) return;
    setSavingCandidateId(candidateId);
    setError("");
    try {
      await removeSingleCandidate(examId, candidateId);
      setAssigned((previous) =>
        previous.filter((assignedId) => String(assignedId) !== String(candidateId)),
      );
      setCandidateToRemove(null);
      showResultModal("Candidate removed successfully.", "success");
    } catch (requestError) {
      console.error("Candidate removal failed:", requestError);
      setCandidateToRemove(null);
      showResultModal(extractRemovalError(requestError), "error");
    } finally {
      setSavingCandidateId(null);
    }
  };

  const handleCandidateAction = (candidate) => {
    const candidateId = candidate?.user_id;
    if (!candidateId) {
      showResultModal("Candidate ID is unavailable.", "error");
      return;
    }
    const isAssigned = assigned.some((assignedId) => String(assignedId) === String(candidateId));
    if (isAssigned) {
      if (!savingCandidateId) setCandidateToRemove(candidate);
      return;
    }
    void assignCandidate(candidateId);
  };

  return {
    savingCandidateId,
    bulkAssigning,
    bulkRemoving,
    showBulkAssignConfirm,
    setShowBulkAssignConfirm,
    showBulkRemoveConfirm,
    setShowBulkRemoveConfirm,
    candidateToRemove,
    setCandidateToRemove,
    assignSelectedCandidates,
    removeSelectedCandidates,
    confirmRemoveCandidate,
    handleCandidateAction,
  };
}
