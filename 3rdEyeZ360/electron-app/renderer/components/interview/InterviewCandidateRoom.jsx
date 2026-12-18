import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import PreCheck from "../../pages/candidate/PreCheck";
import Instructions from "../../pages/candidate/Instructions";
import ActiveExam from "../../pages/candidate/ActiveExam";
import InterviewWaitScreen from "./InterviewWaitScreen";
import { captureDeviceLocation } from "./InterviewLocation";

const API = (import.meta.env.VITE_BACKEND_URL || "http://localhost:3000");
const inFlightCandidateFlow = new Map();
const THEME_STORAGE_KEY = "3rdeyez360.theme";

const THEMES = {
  dark: {
    name: "dark",
    canvas: "#07080d",
    canvasTint:
      "radial-gradient(ellipse at top left, #10152a 0%, #07080d 50%), radial-gradient(ellipse at bottom right, #1a0f2e 0%, #07080d 60%)",
    cardSurface: "rgba(22, 26, 40, 0.84)",
    surfaceGlass: "rgba(255, 255, 255, 0.035)",
    border: "rgba(255, 255, 255, 0.08)",
    borderStrong: "rgba(255, 255, 255, 0.14)",
    textPrimary: "#f1f3fb",
    textSecondary: "#a8afc7",
    textMuted: "#767e96",
    accent: "#5b8cff",
    accentGradient:
      "linear-gradient(135deg, #5b8cff 0%, #a065ff 50%, #ff6ec7 100%)",
    success: "#3ecf8e",
    successBg: "rgba(62, 207, 142, 0.09)",
    successBorder: "rgba(62, 207, 142, 0.28)",
    successBadgeGradient: "linear-gradient(135deg, #3ecf8e 0%, #5b8cff 100%)",
    successTopBar: "linear-gradient(90deg, #3ecf8e 0%, #5b8cff 55%, #a065ff 100%)",
    danger: "#ef6a6a",
    dangerBg: "rgba(239, 106, 106, 0.10)",
    dangerBorder: "rgba(239, 106, 106, 0.32)",
    dangerBadgeGradient: "linear-gradient(135deg, #ff7a7a 0%, #d94a4a 100%)",
    infoBg: "rgba(91, 140, 255, 0.10)",
    infoBorder: "rgba(91, 140, 255, 0.28)",
    glowAccent:
      "0 10px 30px rgba(91, 140, 255, 0.34), 0 0 48px rgba(160, 101, 255, 0.20)",
    glowSuccess: "0 10px 30px rgba(62, 207, 142, 0.35)",
    glowDanger: "0 10px 30px rgba(239, 106, 106, 0.32)",
    cardShadow: "0 28px 80px rgba(0, 0, 0, 0.55)",
  },
  light: {
    name: "light",
    canvas: "#eef1fb",
    canvasTint:
      "radial-gradient(ellipse at top left, #dbe4ff 0%, #eef1fb 45%), radial-gradient(ellipse at bottom right, #ffd9ec 0%, #eef1fb 55%)",
    cardSurface: "rgba(255, 255, 255, 0.92)",
    surfaceGlass: "rgba(20, 28, 60, 0.03)",
    border: "rgba(20, 28, 60, 0.10)",
    borderStrong: "rgba(20, 28, 60, 0.16)",
    textPrimary: "#0b1024",
    textSecondary: "#3a4160",
    textMuted: "#6a7290",
    accent: "#4b60e8",
    accentGradient:
      "linear-gradient(135deg, #4b60e8 0%, #7c3aed 50%, #e94aa8 100%)",
    success: "#0ea564",
    successBg: "rgba(14, 165, 100, 0.09)",
    successBorder: "rgba(14, 165, 100, 0.28)",
    successBadgeGradient: "linear-gradient(135deg, #10b981 0%, #4b60e8 100%)",
    successTopBar: "linear-gradient(90deg, #10b981 0%, #4b60e8 55%, #7c3aed 100%)",
    danger: "#dc2626",
    dangerBg: "rgba(220, 38, 38, 0.08)",
    dangerBorder: "rgba(220, 38, 38, 0.28)",
    dangerBadgeGradient: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
    infoBg: "rgba(75, 96, 232, 0.08)",
    infoBorder: "rgba(75, 96, 232, 0.25)",
    glowAccent:
      "0 12px 32px rgba(75, 96, 232, 0.28), 0 0 48px rgba(124, 58, 237, 0.16)",
    glowSuccess: "0 10px 28px rgba(14, 165, 100, 0.28)",
    glowDanger: "0 10px 28px rgba(220, 38, 38, 0.24)",
    cardShadow: "0 24px 64px rgba(20, 28, 60, 0.14)",
  },
};

function useSyncedTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "light" || stored === "dark") return stored;
    } catch {}
    return "dark";
  });

  useEffect(() => {
    const onStorage = (e) => {
      if (
        e.key === THEME_STORAGE_KEY &&
        (e.newValue === "light" || e.newValue === "dark")
      ) {
        setTheme(e.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return THEMES[theme] || THEMES.dark;
}

function StatusShell({
  eyebrow,
  title,
  description,
  tone = "info",
  interviewName,
  statusLabel,
  infoNote,
  actionLabel,
  onAction,
}) {
  const t = useSyncedTheme();
  const isSuccess = tone === "success";
  const isError = tone === "error";

  const topBar = isSuccess
    ? t.successTopBar
    : isError
      ? t.dangerBadgeGradient
      : t.accentGradient;

  const badgeGradient = isSuccess
    ? t.successBadgeGradient
    : isError
      ? t.dangerBadgeGradient
      : t.accentGradient;

  const badgeGlow = isSuccess
    ? t.glowSuccess
    : isError
      ? t.glowDanger
      : t.glowAccent;

  const eyebrowColor = isSuccess ? t.success : isError ? t.danger : t.accent;
  const statusTileBg = isSuccess
    ? t.successBg
    : isError
      ? t.dangerBg
      : t.infoBg;
  const statusTileBorder = isSuccess
    ? t.successBorder
    : isError
      ? t.dangerBorder
      : t.infoBorder;
  const statusColor = isSuccess ? t.success : isError ? t.danger : t.accent;

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: t.canvas,
        backgroundImage: t.canvasTint,
        color: t.textPrimary,
        fontFamily:
          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        boxSizing: "border-box",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@600;700&display=swap');
        @keyframes icrCardEnter {
          from { opacity: 0; transform: translateY(14px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes icrSpin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      <section
        style={{
          width: "min(620px, 100%)",
          borderRadius: 24,
          background: t.cardSurface,
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: `1px solid ${t.borderStrong}`,
          boxShadow: t.cardShadow,
          overflow: "hidden",
          animation: "icrCardEnter 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        {/* Top gradient bar matching Assessment Completed */}
        <div style={{ height: 3.5, width: "100%", background: topBar }} />

        <div style={{ padding: "36px 34px 28px", textAlign: "center" }}>
          {/* Glowing icon badge */}
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 16,
              margin: "0 auto 20px",
              background: badgeGradient,
              boxShadow: badgeGlow,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
            }}
          >
            {isSuccess ? (
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : isError ? (
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            ) : (
              <span
                style={{
                  width: 24,
                  height: 24,
                  border: "3px solid rgba(255,255,255,0.3)",
                  borderTopColor: "#ffffff",
                  borderRadius: "50%",
                  animation: "icrSpin 0.85s linear infinite",
                }}
              />
            )}
          </div>

          {eyebrow ? (
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 800,
                letterSpacing: 1.5,
                textTransform: "uppercase",
                color: eyebrowColor,
                marginBottom: 10,
              }}
            >
              {eyebrow}
            </div>
          ) : null}

          <h2
            style={{
              margin: "0 0 12px",
              fontSize: 28,
              fontWeight: 700,
              color: t.textPrimary,
              fontFamily: "'Space Grotesk', sans-serif",
              letterSpacing: -0.5,
              lineHeight: 1.2,
            }}
          >
            {title}
          </h2>

          {description ? (
            <p
              style={{
                margin: "0 auto",
                maxWidth: 440,
                fontSize: 14,
                color: t.textSecondary,
                lineHeight: 1.6,
              }}
            >
              {description}
            </p>
          ) : null}

          {/* Side-by-side summary tiles */}
          {interviewName || statusLabel ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1.45fr) minmax(0, 0.95fr)",
                gap: 12,
                marginTop: 26,
                textAlign: "left",
              }}
            >
              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: 14,
                  background: t.surfaceGlass,
                  border: `1px solid ${t.border}`,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: 0.9,
                    textTransform: "uppercase",
                    color: t.textMuted,
                    marginBottom: 6,
                  }}
                >
                  Interview
                </div>
                <div
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: t.textPrimary,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                  title={interviewName}
                >
                  {interviewName || "Interview Session"}
                </div>
              </div>

              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: 14,
                  background: statusTileBg,
                  border: `1px solid ${statusTileBorder}`,
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: 0.9,
                    textTransform: "uppercase",
                    color: t.textMuted,
                    marginBottom: 6,
                  }}
                >
                  Final Status
                </div>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    fontSize: 14,
                    fontWeight: 700,
                    color: statusColor,
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: "50%",
                      background: statusColor,
                      boxShadow: `0 0 8px ${statusColor}`,
                      flexShrink: 0,
                    }}
                  />
                  {statusLabel || "Completed"}
                </div>
              </div>
            </div>
          ) : null}

          {/* Safety notice banner */}
          {infoNote ? (
            <div
              style={{
                marginTop: 12,
                padding: "13px 16px",
                borderRadius: 14,
                background: t.surfaceGlass,
                border: `1px solid ${t.border}`,
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                textAlign: "left",
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke={t.accent}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ flexShrink: 0, marginTop: 2 }}
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span
                style={{
                  fontSize: 12.5,
                  color: t.textMuted,
                  lineHeight: 1.55,
                }}
              >
                {infoNote}
              </span>
            </div>
          ) : null}
        </div>

        {/* Footer CTA matching Assessment Completed */}
        {actionLabel && onAction ? (
          <div
            style={{
              padding: "20px 34px 28px",
              borderTop: `1px solid ${t.border}`,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={onAction}
              style={{
                padding: "12px 26px",
                borderRadius: 12,
                border: "none",
                background: t.accentGradient,
                color: "#ffffff",
                fontSize: 13.5,
                fontWeight: 700,
                letterSpacing: 0.25,
                cursor: "pointer",
                fontFamily: "'Inter', sans-serif",
                boxShadow: t.glowAccent,
                display: "inline-flex",
                alignItems: "center",
                gap: 9,
              }}
            >
              <span>{actionLabel}</span>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>
          </div>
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
    const key = `${assignment.assignment_id}:${accessToken || ""}`;
    let requestPromise = inFlightCandidateFlow.get(key);
    if (!requestPromise) {
      requestPromise = axios
        .post(
          `${API}/api/interviews/assignments/${assignment.assignment_id}/candidate-flow`,
          {},
          { headers },
        )
        .finally(() => {
          inFlightCandidateFlow.delete(key);
        });
      inFlightCandidateFlow.set(key, requestPromise);
    }

    requestPromise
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
      const recordEntryLocation = async () => {
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          try {
            const location = await captureDeviceLocation();
            await axios.post(
              `${API}/api/interviews/assignments/${assignment.assignment_id}/location/entry`,
              location,
              { headers },
            );
            return;
          } catch (locationError) {
            console.warn(
              `[INTERVIEW] Location verification attempt ${attempt} unavailable:`,
              locationError?.response?.data?.detail ||
                locationError?.message ||
                locationError,
            );
            if (attempt < 2) {
              await new Promise((resolve) => setTimeout(resolve, 1500));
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

  const interviewTitle =
    exam?.name || assignment?.interview?.name || "Interview Session";

  if (error) {
    return (
      <StatusShell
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
      <StatusShell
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
