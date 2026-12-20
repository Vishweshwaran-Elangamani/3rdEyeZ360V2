import { useEffect } from "react";
import {
  firstValue,
  getRejectionReason,
  getRequestType,
  hasCompleteExamDetails,
  isPendingRequestStatus,
  isRejectedStatus,
  mergeAssessmentUpdate,
  normalizeItem,
  normalizeRequest,
  toUpper,
} from "../utils/candidateUtils";

export function useCandidateSockets({
  socket,
  user,
  setAssessments,
  setPendingRequestsByAssessment,
  setSharedReports,
  fetchAssessments,
  fetchSharedReports,
  reconcileAssessment,
}) {
  useEffect(() => {
    if (!socket) return undefined;

    const currentCandidateId = firstValue(user?.userid, user?.user_id);

    const matchesCandidate = (payload) => {
      const payloadCandidateId = firstValue(payload?.candidateid, payload?.candidate_id);
      return !payloadCandidateId || String(payloadCandidateId) === String(currentCandidateId);
    };

    const upsertAssessment = async (payload) => {
      if (!matchesCandidate(payload)) return;
      const incoming = normalizeItem(payload?.assessment || payload);
      if (!incoming?.assessmentid) return;

      const next = hasCompleteExamDetails(incoming)
        ? incoming
        : await reconcileAssessment(incoming);

      setAssessments((previous) => {
        const index = previous.findIndex((item) => item.assessmentid === next.assessmentid);
        if (index < 0) return [next, ...previous];
        return previous.map((item, itemIndex) =>
          itemIndex === index ? mergeAssessmentUpdate(item, next) : item,
        );
      });

      setPendingRequestsByAssessment((previous) => {
        const copy = { ...previous };
        const existing = copy[next.assessmentid];

        if (isRejectedStatus(next.status)) {
          copy[next.assessmentid] = normalizeRequest({
            ...(existing || {}),
            requestid: existing?.requestid || `rejected-${next.assessmentid}`,
            assessmentid: next.assessmentid,
            examid: next.examid,
            candidateid: next.candidateid ?? currentCandidateId ?? null,
            type: existing?.type || getRequestType(next),
            status: "REJECTED",
            reason: existing?.reason || "",
            reviewreason: getRejectionReason(next, existing) || "",
          });
          return copy;
        }

        if (!isPendingRequestStatus(next.status)) {
          delete copy[next.assessmentid];
        }
        return copy;
      });
    };

    const upsertExam = (payload) => {
      const next = normalizeItem(payload?.exam || payload);
      if (!next?.examid) return;
      setAssessments((previous) =>
        previous.map((item) =>
          item.examid === next.examid
            ? { ...item, ...next, status: item.status, assessmentstatus: item.assessmentstatus }
            : item,
        ),
      );
    };

    const onAssignmentRemoved = (payload) => {
      if (!matchesCandidate(payload)) return;
      const assessmentId = firstValue(payload?.assessmentid, payload?.assessment_id);
      setAssessments((previous) =>
        previous.filter((item) => item.assessmentid !== assessmentId),
      );
    };

    const onRequestCreated = (payload) => {
      if (!matchesCandidate(payload)) return;
      const request = normalizeRequest(payload?.request || payload);
      if (!request?.assessmentid) return;
      setPendingRequestsByAssessment((previous) => ({
        ...previous,
        [request.assessmentid]: request,
      }));
    };

    const onAssessmentReportShared = (payload) => {
      if (!matchesCandidate(payload)) return;
      const shareId = firstValue(payload?.share_id, payload?.shareid);
      if (!shareId) {
        void fetchSharedReports(true);
        return;
      }
      const nextReport = {
        share_id: shareId,
        exam_id: firstValue(payload?.exam_id, payload?.examid),
        assessment_id: firstValue(payload?.assessment_id, payload?.assessmentid),
        shared_at: firstValue(payload?.shared_at, payload?.sharedat, new Date().toISOString()),
        status: "SHARED",
        snapshot: payload?.snapshot || {},
        viewed_at: null,
      };
      setSharedReports((current) => [
        nextReport,
        ...current.filter((item) => item.share_id !== shareId),
      ]);
    };

    const onSocketConnect = () => {
      void fetchAssessments(true);
      void fetchSharedReports(true);
    };

    const onRequestReviewed = (payload) => {
      if (!matchesCandidate(payload)) return;

      const reviewedRequest = normalizeRequest(payload?.request || payload);
      const assessmentId = firstValue(
        reviewedRequest?.assessmentid,
        payload?.assessmentid,
        payload?.assessment_id,
        payload?.assessment?.assessmentid,
        payload?.assessment?.assessment_id,
      );
      const reviewStatus = toUpper(
        firstValue(
          reviewedRequest?.status,
          payload?.decision,
          payload?.status,
          payload?.assessment?.status,
          payload?.assessment?.assessmentstatus,
        ),
      );
      const reviewReason = String(
        firstValue(
          reviewedRequest?.reviewreason,
          payload?.reviewreason,
          payload?.review_reason,
          payload?.rejectionreason,
          payload?.rejection_reason,
          payload?.reason,
          "",
        ) || "",
      ).trim();

      if (assessmentId) {
        setPendingRequestsByAssessment((previous) => {
          const copy = { ...previous };
          if (isRejectedStatus(reviewStatus)) {
            copy[assessmentId] = normalizeRequest({
              ...(reviewedRequest || {}),
              requestid: reviewedRequest?.requestid || `rejected-${assessmentId}`,
              assessmentid: assessmentId,
              status: "REJECTED",
              reviewreason: reviewReason,
            });
          } else {
            delete copy[assessmentId];
          }
          return copy;
        });
      }

      if (payload?.assessment) {
        void upsertAssessment({
          ...payload.assessment,
          rejectionreason: reviewReason,
        });
      }
    };

    socket.on("assessment_created", upsertAssessment);
    socket.on("assessment_updated", upsertAssessment);
    socket.on("assessment_removed", onAssignmentRemoved);
    socket.on("exam_created", upsertExam);
    socket.on("exam_updated", upsertExam);
    socket.on("request_created", onRequestCreated);
    socket.on("request_reviewed", onRequestReviewed);
    socket.on("assessment_report_shared", onAssessmentReportShared);
    socket.on("connect", onSocketConnect);

    return () => {
      socket.off("assessment_created", upsertAssessment);
      socket.off("assessment_updated", upsertAssessment);
      socket.off("assessment_removed", onAssignmentRemoved);
      socket.off("exam_created", upsertExam);
      socket.off("exam_updated", upsertExam);
      socket.off("request_created", onRequestCreated);
      socket.off("request_reviewed", onRequestReviewed);
      socket.off("assessment_report_shared", onAssessmentReportShared);
      socket.off("connect", onSocketConnect);
    };
  }, [
    socket,
    user,
    setAssessments,
    setPendingRequestsByAssessment,
    setSharedReports,
    fetchAssessments,
    fetchSharedReports,
    reconcileAssessment,
  ]);
}
