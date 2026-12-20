import { useCallback, useEffect, useMemo } from "react";
import { fetchCandidateIdentityReference } from "../../../services/api/candidateApi";
import { startCandidateWebRTC } from "../../../services/media/candidateWebRTC";
import {
  getMonitoringCaptureState,
  startMonitoringCapture,
} from "../../../services/media/cameraStream";

export function useActiveExamMonitoring({
  socket,
  examId,
  assessmentId,
  candidateId,
  accessToken,
  precheckArtifacts,
  isExamRunning,
  nativeLive,
  refs,
}) {
  const { completedRef, entryGrantedRef, intentionalExitRef, monitoringStartedRef, sessionIdRef } =
    refs;

  const precheckMetadata = useMemo(() => {
    const reference = precheckArtifacts?.identityReference || {};
    const referenceId =
      reference.referenceId ||
      reference.reference_id ||
      precheckArtifacts?.referenceId ||
      precheckArtifacts?.reference_id ||
      null;
    const referenceObject =
      reference.referenceObject ||
      reference.reference_object ||
      reference.evidenceObject ||
      reference.evidence_object ||
      precheckArtifacts?.referenceObject ||
      precheckArtifacts?.reference_object ||
      null;
    const referenceBucket =
      reference.referenceBucket ||
      reference.reference_bucket ||
      reference.evidenceBucket ||
      reference.evidence_bucket ||
      precheckArtifacts?.referenceBucket ||
      precheckArtifacts?.reference_bucket ||
      null;
    const status = String(
      reference.status ||
        reference.referenceStatus ||
        reference.reference_status ||
        precheckArtifacts?.identityReferenceStatus ||
        precheckArtifacts?.identity_reference_status ||
        "",
    ).toUpperCase();

    return {
      completed: Boolean(status === "VALIDATED" && referenceId && referenceObject),
      status,
      referenceId,
      referenceObject,
      referenceBucket,
      photoCapturedAt:
        reference.photoCapturedAt ||
        reference.photo_captured_at ||
        precheckArtifacts?.photoCapturedAt ||
        null,
      validation: reference.validation || precheckArtifacts?.identityReferenceValidation || null,
      voiceRecordedAt: precheckArtifacts?.voiceRecordedAt || null,
      voiceSampleMimeType: precheckArtifacts?.voiceSampleMimeType || null,
      voiceValidationBypassed: Boolean(
        precheckArtifacts?.voiceValidationBypassed ||
          precheckArtifacts?.voice_validation_bypassed,
      ),
      temporary: precheckArtifacts?.temporary === true,
    };
  }, [precheckArtifacts]);

  const startAiMonitoring = useCallback(
    async (reason = "EXAM_ENTRY") => {
      if (!window.electronAPI?.startCapture) {
        console.warn("[MONITORING] startCapture API is not available.");
        return false;
      }
      if (!assessmentId || !candidateId || !examId) {
        console.warn("[MONITORING] Missing identifiers for AI monitoring.", {
          assessmentId,
          candidateId,
          examId,
          reason,
        });
        return false;
      }

      monitoringStartedRef.current = true;
      try {
        let identityReference = precheckMetadata;
        if (String(assessmentId).startsWith("INTASM-IASN-") && accessToken) {
          try {
            const ref = (await fetchCandidateIdentityReference(assessmentId)) || {};
            const id = ref.reference_id || ref.referenceid;
            const object = ref.evidence_object || ref.evidenceobject;
            if (String(ref.status).toUpperCase() === "VALIDATED" && id && object) {
              identityReference = {
                ...precheckMetadata,
                completed: true,
                referenceId: id,
                referenceObject: object,
                referenceBucket:
                  ref.evidence_bucket || ref.evidencebucket || precheckMetadata.referenceBucket,
              };
            }
          } catch (error) {
            console.error("[INTERVIEW BIOMETRIC] Validated reference unavailable", {
              assessmentId,
              status: error?.response?.status,
              message: error?.message,
            });
          }
        }

        await window.electronAPI.startCapture({
          assessmentId,
          candidateId,
          examId,
          token: accessToken,
          sessionId: sessionIdRef.current,
          monitoringMode: "full",
          monitoring_mode: "full",
          reason,
          precheck: identityReference,
          identityComparisonEnabled: identityReference.completed,
          identity_comparison_enabled: identityReference.completed,
          identityReferenceId: identityReference.referenceId,
          identity_reference_id: identityReference.referenceId,
          identityReferenceObject: identityReference.referenceObject,
          identity_reference_object: identityReference.referenceObject,
          identityReferenceBucket: identityReference.referenceBucket,
          identity_reference_bucket: identityReference.referenceBucket,
          identityReferenceCapturedAt: identityReference.photoCapturedAt,
          identity_reference_captured_at: identityReference.photoCapturedAt,
        });
        return true;
      } catch (error) {
        monitoringStartedRef.current = false;
        console.error("[MONITORING] Failed to start capture", error);
        return false;
      }
    },
    [
      accessToken,
      assessmentId,
      candidateId,
      examId,
      monitoringStartedRef,
      precheckMetadata,
      sessionIdRef,
    ],
  );

  useEffect(() => {
    if (!socket || !examId || !candidateId) return undefined;
    let cancelled = false;
    startCandidateWebRTC({
      socket,
      examid: examId,
      assessmentid: assessmentId,
      candidateid: candidateId,
    }).catch((error) => {
      if (!cancelled) console.error("Unable to continue live examiner camera stream", error);
    });
    return () => {
      cancelled = true;
    };
  }, [socket, examId, assessmentId, candidateId]);

  useEffect(() => {
    if (!isExamRunning || !assessmentId || !accessToken) return undefined;
    let busy = false;
    const timer = window.setInterval(async () => {
      if (
        busy ||
        completedRef.current ||
        intentionalExitRef.current ||
        !entryGrantedRef.current ||
        monitoringStartedRef.current
      ) {
        return;
      }
      busy = true;
      try {
        await startAiMonitoring("INTERVIEW_MONITORING_RETRY");
      } finally {
        busy = false;
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, [
    accessToken,
    assessmentId,
    completedRef,
    entryGrantedRef,
    intentionalExitRef,
    isExamRunning,
    monitoringStartedRef,
    startAiMonitoring,
  ]);

  useEffect(() => {
    if (!nativeLive || !isExamRunning || !assessmentId || !candidateId || !examId || !accessToken) {
      return undefined;
    }
    let cancelled = false;
    let busy = false;
    const ensureFrames = async () => {
      if (
        cancelled ||
        busy ||
        completedRef.current ||
        intentionalExitRef.current ||
        !entryGrantedRef.current
      ) {
        return;
      }
      const health = getMonitoringCaptureState();
      const healthAssessmentId = String(
        health.session?.assessmentId ||
          health.session?.assessmentid ||
          health.session?.assessment_id ||
          "",
      );
      if (
        health.frameCaptureRunning &&
        health.cameraTrackLive &&
        health.monitoringMode === "full" &&
        healthAssessmentId === String(assessmentId)
      ) {
        return;
      }
      busy = true;
      try {
        await startAiMonitoring("NATIVE_LIVE_CAPTURE_HEALTH");
        await startMonitoringCapture({
          assessmentId,
          candidateId,
          examId,
          token: accessToken,
          sessionId: sessionIdRef.current,
          monitoringMode: "full",
          monitoring_mode: "full",
        });
      } catch (error) {
        console.error("[NATIVE LIVE] AI monitoring startup failed", error);
      } finally {
        busy = false;
      }
    };
    void ensureFrames();
    const timer = window.setInterval(ensureFrames, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    accessToken,
    assessmentId,
    candidateId,
    completedRef,
    entryGrantedRef,
    examId,
    intentionalExitRef,
    isExamRunning,
    nativeLive,
    sessionIdRef,
    startAiMonitoring,
  ]);

  return { startAiMonitoring };
}
