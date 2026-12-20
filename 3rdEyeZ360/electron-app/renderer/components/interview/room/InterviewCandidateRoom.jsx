import React, { useEffect, useState } from "react";
import useAuthStore from "../../../store/authStore";
import PreCheck from "../../../pages/candidate/precheck/PreCheck";
import Instructions from "../../../pages/candidate/instructions/Instructions";
import ActiveExam from "../../../pages/candidate/active-exam/ActiveExam";
import InterviewWaitScreen from "../wait/InterviewWaitScreen";
import { captureDeviceLocation } from "../location/InterviewLocation";
import {
  enterInterviewAssessment,
  fetchAssignmentAdmission,
  startInterviewCandidateFlow,
  submitAssignmentLocation,
} from "../../../services/api/interviewerApi";
import { RoomStatusShell } from "./RoomStatusShell";
import "../../../styles/interview/InterviewCandidateRoom.css";

const inFlightCandidateFlow = new Map();

export default function InterviewCandidateRoom({ assignment, onExit }) {
  const { accessToken } = useAuthStore();
  const [phase, setPhase] = useState("LOAD");
  const [exam, setExam] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [artifacts, setArtifacts] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    const key = `${assignment.assignment_id}:${accessToken || ""}`;
    let requestPromise = inFlightCandidateFlow.get(key);
    if (!requestPromise) {
      requestPromise = startInterviewCandidateFlow(assignment.assignment_id).finally(() => {
        inFlightCandidateFlow.delete(key);
      });
      inFlightCandidateFlow.set(key, requestPromise);
    }

    requestPromise
      .then((data) => {
        if (mounted) {
          setExam(data.exam);
          setAssessment(data.assessment);
          setPhase("PRECHECK");
        }
      })
      .catch((flowError) => {
        if (mounted) setError(flowError.response?.data?.detail || flowError.message);
      });

    return () => {
      mounted = false;
    };
  }, [assignment.assignment_id, accessToken]);

  const enterTemporaryInterview = async () => {
    setError("");
    try {
      const assessmentId = assessment?.assessmentid || assessment?.assessment_id;
      if (!assessmentId) {
        throw new Error("Temporary interview assessment ID is unavailable.");
      }

      const sessionId = `INTSES-${assignment.assignment_id}-${Date.now()}`;
      const data = await enterInterviewAssessment(assessmentId, {
        sessionid: sessionId,
        session_id: sessionId,
        fromwaitingroom: false,
        from_waiting_room: false,
      });

      const enteredAssessment = data?.assessment || data;
      if (enteredAssessment) {
        setAssessment((current) => ({
          ...current,
          ...enteredAssessment,
          activesessionid:
            enteredAssessment.activesessionid || enteredAssessment.active_session_id || sessionId,
          active_session_id:
            enteredAssessment.active_session_id || enteredAssessment.activesessionid || sessionId,
        }));
      }

      setPhase("ACTIVE");

      const recordEntryLocation = async () => {
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          try {
            const location = await captureDeviceLocation();
            await submitAssignmentLocation(assignment.assignment_id, "entry", location);
            return;
          } catch (locationError) {
            console.warn(
              `[INTERVIEW] Location verification attempt ${attempt} unavailable:`,
              locationError?.response?.data?.detail || locationError?.message || locationError,
            );
            if (attempt < 2) {
              await new Promise((resolve) => window.setTimeout(resolve, 1500));
            }
          }
        }
      };
      void recordEntryLocation();
    } catch (entryError) {
      console.error("[TEMPORARY INTERVIEW] Entry bootstrap failed", entryError);
      setError(
        entryError.response?.data?.detail ||
          entryError.message ||
          "Unable to enter the temporary interview.",
      );
    }
  };

  const handleActiveReturnToDashboard = async () => {
    try {
      const admission = await fetchAssignmentAdmission(assignment.assignment_id);
      const admissionStatus = admission?.admission_status;
      const interviewStatus = admission?.interview_status;

      console.warn("[INTERVIEW ADMISSION CHECK]", {
        assignmentId: assignment.assignment_id,
        admissionStatus,
        interviewStatus,
        currentPhase: phase,
        assessmentId: assessment?.assessmentid || assessment?.assessment_id,
      });

      if (interviewStatus === "STARTED" && admissionStatus === "ADMITTED") {
        console.warn("[INTERVIEW] Dashboard return ignored: candidate is still admitted.");
        return;
      }

      console.warn("[INTERVIEW] Admission is no longer active. Restarting precheck.");
      setArtifacts(null);
      setPhase("PRECHECK");
    } catch (err) {
      console.error("[INTERVIEW] Could not verify admission before leaving ActiveExam", err);
    }
  };

  const interviewTitle = exam?.name || assignment?.interview?.name || "Interview Session";

  if (error) {
    return (
      <RoomStatusShell
        eyebrow="Session Interrupted"
        title="Interview Failed"
        description={error}
        tone="error"
        interviewName={interviewTitle}
        statusLabel="Failed"
        infoNote="Camera monitoring and secured interview controls have been released. Return to your dashboard to retry or contact your interviewer."
        actionLabel="Back to Dashboard"
        onAction={onExit}
      />
    );
  }

  if (!exam || !assessment) {
    return (
      <RoomStatusShell
        eyebrow="Initializing Workspace"
        title="Preparing Interview Flow"
        description="Setting up your precheck and live proctoring session..."
        tone="info"
      />
    );
  }

  if (phase === "PRECHECK") {
    return (
      <PreCheck
        exam={{
          ...exam,
          assessmentid: assessment?.assessmentid || assessment?.assessment_id,
          assessment_id: assessment?.assessmentid || assessment?.assessment_id,
        }}
        accessToken={accessToken}
        interviewAssignmentId={assignment.assignment_id}
        interviewProfilePictureUrl={assignment.profile_picture_url || ""}
        reuseExistingSetup={false}
        onPass={(precheckResult) => {
          setArtifacts(precheckResult);
          setPhase("INSTRUCTIONS");
        }}
        onBack={onExit}
        onLogout={onExit}
      />
    );
  }

  if (phase === "INSTRUCTIONS") {
    return (
      <Instructions
        exam={exam}
        assessment={assessment}
        onStart={() => setPhase("WAITING")}
        onLogout={onExit}
      />
    );
  }

  if (phase === "WAITING") {
    return (
      <InterviewWaitScreen
        assignment={assignment}
        exam={exam}
        assessment={assessment}
        accessToken={accessToken}
        onApproved={enterTemporaryInterview}
        onReturnToDashboard={onExit}
        onLogout={onExit}
      />
    );
  }

  if (phase === "ACTIVE") {
    return (
      <ActiveExam
        exam={exam}
        assessment={assessment}
        precheckArtifacts={artifacts}
        onComplete={() => setPhase("DONE")}
        onReturnToDashboard={handleActiveReturnToDashboard}
        onLogout={onExit}
      />
    );
  }

  return (
    <RoomStatusShell
      eyebrow="Secured Session Closed"
      title="Interview Completed"
      description="The interviewer has ended this interview. Your secured session has been closed safely."
      tone="success"
      interviewName={interviewTitle}
      statusLabel="Completed"
      infoNote="Camera monitoring, secured browsing, and interview controls have been closed. Select Return to Dashboard to leave the session safely."
      actionLabel="Return to Dashboard"
      onAction={onExit}
    />
  );
}
