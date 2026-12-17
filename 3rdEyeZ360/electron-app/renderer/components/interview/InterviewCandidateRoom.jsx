import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import PreCheck from "../../pages/candidate/PreCheck";
import Instructions from "../../pages/candidate/Instructions";
import ActiveExam from "../../pages/candidate/ActiveExam";
import InterviewWaitScreen from "./InterviewWaitScreen";
import { captureDeviceLocation } from "./InterviewLocation";

const API = "http://localhost:3000";

function StatusShell({ title, description, tone = "info", actionLabel, onAction }) {
  const accent =
    tone === "error"
      ? "#ef6a6a"
      : tone === "success"
        ? "#3ecf8e"
        : "#5b8cff";
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: 24,
        background: "#07080d",
        backgroundImage:
          "radial-gradient(ellipse at top left, #10152a 0%, #07080d 50%), radial-gradient(ellipse at bottom right, #1a0f2e 0%, #07080d 60%)",
        color: "#f1f3fb",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      }}
    >
      <section
        style={{
          width: "min(520px, 100%)",
          padding: 32,
          borderRadius: 22,
          background: "rgba(22, 26, 40, 0.72)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: `1px solid ${accent}44`,
          textAlign: "center",
          boxShadow: "0 24px 60px rgba(0,0,0,0.4)",
        }}
      >
        <h2 style={{ margin: "0 0 10px", fontSize: 22, fontFamily: "'Space Grotesk', sans-serif" }}>
          {title}
        </h2>
        {description ? (
          <p style={{ margin: "0 0 22px", fontSize: 14, color: "#a8afc7", lineHeight: 1.6 }}>
            {description}
          </p>
        ) : null}
        {actionLabel && onAction ? (
          <button
            onClick={onAction}
            style={{
              padding: "11px 22px",
              borderRadius: 12,
              border: "none",
              background: "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
              color: "#ffffff",
              fontSize: 13.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {actionLabel}
          </button>
        ) : null}
      </section>
    </main>
  );
}

export default function InterviewCandidateRoom({ assignment, onExit }) {
  const { accessToken } = useAuthStore();
  const [phase, setPhase] = useState("LOAD");
  const [exam, setExam] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [artifacts, setArtifacts] = useState(null);
  const [error, setError] = useState("");
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );

  useEffect(() => {
    let mounted = true;
    axios
      .post(
        `${API}/api/interviews/assignments/${assignment.assignment_id}/candidate-flow`,
        {},
        { headers },
      )
      .then((r) => {
        if (mounted) {
          setExam(r.data.exam);
          setAssessment(r.data.assessment);
          setPhase("PRECHECK");
        }
      })
      .catch((e) => {
        if (mounted) setError(e.response?.data?.detail || e.message);
      });
    return () => {
      mounted = false;
    };
  }, [assignment.assignment_id, accessToken, headers]);

  // TEMPORARY_INTERVIEW_ENTRY_BOOTSTRAP_V1
  const enterTemporaryInterview = async () => {
    setError("");

    try {
      const assessmentId =
        assessment?.assessmentid || assessment?.assessment_id;

      if (!assessmentId) {
        throw new Error("Temporary interview assessment ID is unavailable.");
      }

      const sessionId =
        "INTSES-" + assignment.assignment_id + "-" + Date.now();

      const response = await axios.post(
        API + "/api/assessments/" + assessmentId + "/enter",
        {
          sessionid: sessionId,
          session_id: sessionId,
          fromwaitingroom: false,
          from_waiting_room: false,
        },
        { headers },
      );

      const enteredAssessment = response.data?.assessment || response.data;

      if (enteredAssessment) {
        setAssessment((current) => ({
          ...current,
          ...enteredAssessment,
          activesessionid:
            enteredAssessment.activesessionid ||
            enteredAssessment.active_session_id ||
            sessionId,
          active_session_id:
            enteredAssessment.active_session_id ||
            enteredAssessment.activesessionid ||
            sessionId,
        }));
      }

      setPhase("ACTIVE");
      try {
        const location = await captureDeviceLocation();
        await axios.post(
          `${API}/api/interviews/assignments/${assignment.assignment_id}/location/entry`,
          location,
          { headers },
        );
      } catch (locationError) {
        console.warn(
          "[INTERVIEW] Location verification unavailable",
          locationError,
        );
      }
    } catch (entryError) {
      console.error("[TEMPORARY INTERVIEW] Entry bootstrap failed", entryError);

      setError(
        entryError.response?.data?.detail ||
          entryError.message ||
          "Unable to enter the temporary interview.",
      );
    }
  };

  if (error) {
    return (
      <StatusShell
        title="Interview Failed"
        description={error}
        tone="error"
        actionLabel="Back to Dashboard"
        onAction={onExit}
      />
    );
  }

  if (!exam || !assessment) {
    return (
      <StatusShell
        title="Preparing Interview Flow"
        description="Setting up your precheck and live proctoring session..."
        tone="info"
      />
    );
  }

  if (phase === "PRECHECK") {
    return (
      <PreCheck
        exam={{...exam, assessmentid: assessment?.assessmentid || assessment?.assessment_id, assessment_id: assessment?.assessmentid || assessment?.assessment_id}}
        accessToken={accessToken}
        interviewAssignmentId={assignment.assignment_id}
        interviewProfilePictureUrl={assignment.profile_picture_url || ""}
        reuseExistingSetup={false}
        onPass={(x) => {
          setArtifacts(x);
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
        onReturnToDashboard={async () => {
          try {
            const response = await axios.get(
              `${API}/api/interviews/assignments/${assignment.assignment_id}/admission`,
              { headers },
            );

            const admissionStatus = response.data?.admission_status;
            const interviewStatus = response.data?.interview_status;

            console.warn("[INTERVIEW ADMISSION CHECK]", {
              assignmentId: assignment.assignment_id,
              admissionStatus,
              interviewStatus,
              currentPhase: phase,
              assessmentId:
                assessment?.assessmentid || assessment?.assessment_id,
            });

            if (
              interviewStatus === "STARTED" &&
              admissionStatus === "ADMITTED"
            ) {
              console.warn(
                "[INTERVIEW] Dashboard return ignored: candidate is still admitted.",
              );
              return;
            }

            console.warn(
              "[INTERVIEW] Admission is no longer active. Restarting precheck.",
            );

            setArtifacts(null);
            setPhase("PRECHECK");
          } catch (err) {
            console.error(
              "[INTERVIEW] Could not verify admission before leaving ActiveExam",
              err,
            );
          }
        }}
        onLogout={onExit}
      />
    );
  }

  return (
    <StatusShell
      title="Interview Completed"
      description="Your interview session has ended. Thank you for participating."
      tone="success"
      actionLabel="Return to Dashboard"
      onAction={onExit}
    />
  );
}
