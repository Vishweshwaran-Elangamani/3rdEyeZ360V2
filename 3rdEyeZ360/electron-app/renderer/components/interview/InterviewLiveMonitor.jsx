import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import { useSocket } from "../../hooks/useSocket";
import NativeInterviewCall from "./NativeInterviewCall";
import ChatWindow from "../common/ChatWindow";
import useExaminerWebRTC from "../../services/examinerWebRTC";

const API = "http://localhost:3000";
const C = {
  bg: "#081121",
  panel: "#101b2f",
  card: "#17243a",
  line: "#2c3c56",
  text: "#f8fafc",
  muted: "#9eb1ca",
  red: "#ff4757",
  amber: "#ffb020",
  green: "#20c978",
  blue: "#5b8cff",
};
const CHAT_THEME = {
  panelBg: C.panel,
  surfaceGlass: C.card,
  surfaceGlassHover: "#1f2e48",
  border: C.line,
  borderStrong: "#3b4f70",
  textPrimary: C.text,
  textSecondary: "#dbe6f5",
  textMuted: C.muted,
  accent: C.blue,
  accentSoft: "rgba(91,140,255,0.16)",
  danger: C.red,
  dangerBg: "rgba(255,71,87,0.16)",
  inputBg: "#0d1729",
};

const pick = (...v) => v.find((x) => x !== undefined && x !== null && x !== "");
const title = (v) =>
  String(v || "Monitoring event")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
const btn = (t) => ({
  padding: "9px 13px",
  borderRadius: 9,
  border: `1px solid ${t}`,
  background: `${t}20`,
  color: "#fff",
  fontWeight: 800,
  cursor: "pointer",
});

function parseServerDateMs(value) {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  const text = String(value).trim();
  if (!text) return 0;
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const timestamp = new Date(hasTimezone ? text : `${text}Z`).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function formatCountdown(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function LiveVideo({ stream, status }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current) return;
    ref.current.srcObject = stream || null;
    if (stream) ref.current.play().catch(() => {});
  }, [stream]);
  return (
    <div
      style={{
        background: "#020617",
        border: `1px solid ${C.line}`,
        borderRadius: 14,
        overflow: "hidden",
        position: "relative",
        minHeight: 330,
      }}
    >
      <video
        ref={ref}
        autoPlay
        playsInline
        muted
        style={{
          display: stream ? "block" : "none",
          width: "100%",
          height: 380,
          objectFit: "contain",
          background: "#000",
        }}
      />
      {!stream && (
        <div
          style={{
            height: 380,
            display: "grid",
            placeItems: "center",
            textAlign: "center",
            color: C.muted,
          }}
        >
          <div>
            <div style={{ fontSize: 42 }}>◉</div>
            <b style={{ color: C.text }}>Waiting for candidate camera</b>
            <div style={{ marginTop: 8, fontSize: 13 }}>Connection: {status}</div>
          </div>
        </div>
      )}
      <span
        style={{
          position: "absolute",
          top: 12,
          left: 12,
          padding: "6px 10px",
          borderRadius: 999,
          background: stream ? "#064e3b" : "#42161b",
          color: stream ? "#86efac" : "#fecaca",
          fontWeight: 900,
          fontSize: 12,
        }}
      >
        {stream ? "● LIVE" : "● CONNECTING"}
      </span>
    </div>
  );
}

export default function InterviewLiveMonitor({ assignmentId }) {
  const { accessToken, user } = useAuthStore();
  const socket = useSocket(accessToken);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken]
  );
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(""),
    [images, setImages] = useState({}),
    [loadingImages, setLoadingImages] = useState({});

  const [clock, setClock] = useState(() => Date.now());
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);
  const [addMinutesInput, setAddMinutesInput] = useState("");
  const [reduceMinutesInput, setReduceMinutesInput] = useState("");
  const [timeBusy, setTimeBusy] = useState(false);
  const [timeMessage, setTimeMessage] = useState("");
  const timeMenuRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!timeMenuOpen) return undefined;
    const onOutside = (event) => {
      if (!timeMenuRef.current?.contains(event.target)) setTimeMenuOpen(false);
    };
    const onEscape = (event) => {
      if (event.key === "Escape") setTimeMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [timeMenuOpen]);

  const load = useCallback(async () => {
    try {
      const r = await axios.get(
        `${API}/api/interviews/assignments/${assignmentId}/monitor`,
        { headers }
      );
      setData(r.data);
      setError("");
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    }
  }, [assignmentId, headers]);

  useEffect(() => {
    load();
    const x = setInterval(load, 3000);
    return () => clearInterval(x);
  }, [load]);

  const assessment = data?.assessment || {},
    exam = data?.exam || {},
    assignment = data?.assignment || {},
    interview = data?.interview || {},
    candidate = data?.candidate || {},
    violations = Array.isArray(data?.violations) ? data.violations : [],
    warnings = Array.isArray(data?.warnings) ? data.warnings : [];

  const examId = pick(exam.examid, exam.exam_id, `INTEX-${assignmentId}`),
    assessmentId = pick(
      assessment.assessmentid,
      assessment.assessment_id,
      `INTASM-${assignmentId}`
    ),
    candidateId = pick(
      candidate.userid,
      candidate.user_id,
      assignment?.candidate_id
    ),
    candidateName = pick(
      candidate.name,
      candidate.full_name,
      candidate.email,
      candidateId
    ),
    interviewerId = pick(
      user?.userid,
      user?.user_id,
      assignment?.interviewer_id
    );

  useEffect(() => {
    if (!socket || !examId) return undefined;
    const onExamUpdated = (payload) => {
      const updated = payload?.exam || payload;
      const updatedId = updated?.examid || updated?.exam_id;
      if (!updatedId || String(updatedId) !== String(examId)) return;
      setData((previous) =>
        previous
          ? { ...previous, exam: { ...(previous.exam || {}), ...updated } }
          : previous
      );
    };
    socket.on("exam_updated", onExamUpdated);
    return () => {
      socket.off("exam_updated", onExamUpdated);
    };
  }, [socket, examId]);

  const examStatus = String(
    pick(exam.status, exam.examstatus, exam.exam_status, assignment.interview_status, "SCHEDULED")
  ).toUpperCase();
  const isRunning = examStatus === "RUNNING" || examStatus === "STARTED";
  const isPaused = examStatus === "PAUSED";
  const isCompleted = examStatus === "COMPLETED" || examStatus === "TERMINATED";

  const baseDurationMinutes = Number(
    pick(exam.durationminutes, exam.duration_minutes, interview.duration_minutes, 60) || 60
  );
  const extensionMinutes = Number(
    pick(
      exam.timeextensionminutes,
      exam.time_extension_minutes,
      assignment.time_extension_minutes,
      0
    ) || 0
  );
  const deadlineMs = parseServerDateMs(
    pick(
      exam.sessiondeadlineat,
      exam.session_deadline_at,
      assignment.session_deadline_at
    )
  );
  const startedMs = parseServerDateMs(
    pick(exam.startedat, exam.started_at, assignment.started_at)
  );
  const fallbackDeadlineMs =
    startedMs > 0
      ? startedMs + Math.max(0, baseDurationMinutes + extensionMinutes) * 60000
      : 0;
  const effectiveDeadlineMs = deadlineMs > 0 ? deadlineMs : fallbackDeadlineMs;

  const pausedRemainingRaw = pick(
    exam.pausedremainingseconds,
    exam.paused_remaining_seconds,
    assignment.paused_remaining_seconds
  );
  const hasPausedRemaining =
    pausedRemainingRaw !== undefined &&
    pausedRemainingRaw !== null &&
    pausedRemainingRaw !== "" &&
    Number.isFinite(Number(pausedRemainingRaw));

  const sessionRemainingMs = isCompleted
    ? 0
    : isPaused && hasPausedRemaining
    ? Math.max(0, Number(pausedRemainingRaw) * 1000)
    : isRunning && effectiveDeadlineMs > 0
    ? Math.max(0, effectiveDeadlineMs - clock)
    : Math.max(0, (baseDurationMinutes + extensionMinutes) * 60000);

  const sessionTimerText = formatCountdown(sessionRemainingMs);
  const isLowTime = isRunning && sessionRemainingMs > 0 && sessionRemainingMs <= 300000;

  const flashTimeMessage = (msg) => {
    setTimeMessage(msg);
    window.setTimeout(() => setTimeMessage(""), 4000);
  };

  const adjustTime = async (direction, rawMinutes) => {
    if (!isRunning) {
      flashTimeMessage("Time can only be adjusted while the interview is running.");
      return;
    }
    const value = Number(rawMinutes);
    if (!Number.isInteger(value) || value < 1) {
      flashTimeMessage("Enter a positive whole number of minutes.");
      return;
    }
    if (direction === "reduce" && value * 60000 >= sessionRemainingMs) {
      flashTimeMessage("Cannot reduce more time than currently remaining.");
      return;
    }
    setTimeBusy(true);
    setError("");
    try {
      const endpoint =
        direction === "add"
          ? `${API}/api/exams/${examId}/extend-time`
          : `${API}/api/exams/${examId}/reduce-time`;
      const response = await axios.patch(endpoint, { minutes: value }, { headers });
      const updatedExam = response.data?.exam || response.data;
      if (updatedExam) {
        setData((previous) =>
          previous
            ? { ...previous, exam: { ...(previous.exam || {}), ...updatedExam } }
            : previous
        );
      }
      flashTimeMessage(
        direction === "add"
          ? `Added ${value} minute${value === 1 ? "" : "s"} to the interview.`
          : `Reduced ${value} minute${value === 1 ? "" : "s"} from the interview.`
      );
      setAddMinutesInput("");
      setReduceMinutesInput("");
      setTimeMenuOpen(false);
    } catch (e) {
      flashTimeMessage(
        e.response?.data?.detail || e.message || "Unable to adjust interview time."
      );
    } finally {
      setTimeBusy(false);
    }
  };

  const chatReady = Boolean(data?.exam && data?.assessment && examId && candidateId);
  const nativeLive =
    String(interview?.interview_mode || exam?.interview_mode || "").toUpperCase() ===
    "NATIVE_LIVE";
  const rtc = useExaminerWebRTC(socket, examId, interviewerId);
  const live = {
    stream: candidateId ? rtc.streams[String(candidateId)] : null,
    status: candidateId ? rtc.states[String(candidateId)] || "waiting" : "waiting",
  };

  useEffect(() => {
    if (socket?.connected && candidateId && assessmentId) {
      rtc.requestStream(candidateId, assessmentId, true);
    }
  }, [socket?.connected, candidateId, assessmentId, examId, interviewerId]);

  const vcount = Number(
      pick(
        assessment.violationcount,
        assessment.violation_count,
        violations.filter(
          (v) => String(v.review_status || v.reviewstatus) !== "REJECTED"
        ).length,
        0
      )
    ),
    wcount = Number(
      pick(assessment.warningcount, assessment.warning_count, warnings.length, 0)
    ),
    threshold = Number(
      pick(
        assessment.violationthreshold,
        assessment.violation_threshold,
        exam.violationthreshold,
        exam.violation_threshold,
        0
      )
    ),
    pending = Boolean(
      pick(
        assessment.interviewthresholdreviewpending,
        assessment.interview_threshold_review_pending,
        false
      )
    );

  const getImage = useCallback(
    async (v) => {
      const id = v.violationid || v.violation_id;
      if (!id || images[id] || loadingImages[id]) return;
      setLoadingImages((x) => ({ ...x, [id]: true }));
      try {
        const r = await axios.get(`${API}/api/violations/${id}/evidence`, {
          headers,
        });
        const src = pick(
          r.data?.data_url,
          r.data?.dataurl,
          r.data?.image_url,
          r.data?.imageurl
        );
        setImages((x) => ({ ...x, [id]: src || "" }));
      } catch {
        setImages((x) => ({ ...x, [id]: "" }));
      } finally {
        setLoadingImages((x) => ({ ...x, [id]: false }));
      }
    },
    [headers, images, loadingImages]
  );

  useEffect(() => {
    violations
      .filter((v) =>
        pick(
          v.evidenceavailable,
          v.evidence_available,
          v.evidenceobject,
          v.evidence_object,
          false
        )
      )
      .slice(0, 30)
      .forEach(getImage);
  }, [violations, getImage]);

  const review = async (v, status) => {
    const id = v.violationid || v.violation_id;
    let reason = "";
    if (status === "REJECTED") {
      reason =
        window.prompt("Reason for rejecting this evidence:", "False positive") ||
        "";
      if (!reason) return;
    }
    setBusy(id + status);
    try {
      await axios.patch(
        `${API}/api/violations/${id}/review`,
        { status, reason },
        { headers }
      );
      await load();
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setBusy("");
    }
  };

  const decide = async (decision) => {
    if (decision === "TERMINATE" && !window.confirm("Terminate this interview now?"))
      return;
    setBusy(decision);
    try {
      await axios.patch(
        `${API}/api/interviews/assignments/${assignmentId}/threshold-decision`,
        { decision },
        { headers }
      );
      await load();
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div style={{ color: C.text, display: "grid", gap: 16 }}>
      {pending && (
        <div
          style={{
            position: "sticky",
            top: 8,
            zIndex: 50,
            padding: 18,
            borderRadius: 14,
            border: `2px solid ${C.red}`,
            background: "linear-gradient(135deg,#49131b,#2a1017)",
            boxShadow: "0 12px 34px #ff475733",
          }}
        >
          <b style={{ fontSize: 17, color: "#ffd2d7" }}>
            VIOLATION THRESHOLD REACHED: INTERVIEWER DECISION REQUIRED
          </b>
          <p style={{ margin: "8px 0 12px" }}>
            {vcount} of {threshold || "—"} active violations. Candidate monitoring
            remains active.
          </p>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              style={btn(C.green)}
              onClick={() => decide("CONTINUE")}
              disabled={!!busy}
            >
              Continue interview
            </button>
            <button
              style={btn(C.red)}
              onClick={() => decide("TERMINATE")}
              disabled={!!busy}
            >
              Terminate interview
            </button>
          </div>
        </div>
      )}
      {error && (
        <div
          style={{
            background: "#43141b",
            border: `1px solid ${C.red}`,
            padding: 12,
            borderRadius: 10,
            color: "#fecaca",
          }}
        >
          {error}
        </div>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(430px,1.15fr) minmax(320px,.85fr)",
          gap: 16,
          alignItems: "start",
        }}
      >
        <section
          style={{
            background: C.panel,
            border: `1px solid ${C.line}`,
            borderRadius: 16,
            padding: 16,
            position: "sticky",
            top: 100,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <div>
              <h3 style={{ margin: 0 }}>Live candidate camera</h3>
              <div style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>
                {candidate.email || candidate.user_email || candidateId}
              </div>
            </div>
            <span style={{ color: C.muted, fontSize: 12 }}>{live.status}</span>
          </div>
          {nativeLive ? (
            <div style={{ height: 480 }}>
              <NativeInterviewCall assignmentId={assignmentId} role="interviewer" />
            </div>
          ) : (
            <LiveVideo stream={live.stream} status={live.status} />
          )}
        </section>

        <div style={{ display: "grid", gap: 14 }}>
          {/* Interview Session Timer + Add/Reduce Time Controls */}
          <div
            ref={timeMenuRef}
            style={{
              position: "relative",
              background: C.card,
              border: `1px solid ${isLowTime ? C.amber : isPaused ? C.amber : C.line}`,
              borderRadius: 14,
              padding: "13px 15px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 10.5,
                  fontWeight: 800,
                  letterSpacing: 0.7,
                  textTransform: "uppercase",
                  color: C.muted,
                }}
              >
                <span>Session Timer</span>
                <span
                  style={{
                    padding: "2px 7px",
                    borderRadius: 999,
                    fontSize: 9,
                    fontWeight: 900,
                    background: isRunning
                      ? "rgba(32,201,120,0.16)"
                      : isPaused
                      ? "rgba(255,176,32,0.16)"
                      : "rgba(158,177,202,0.14)",
                    color: isRunning ? C.green : isPaused ? C.amber : C.muted,
                  }}
                >
                  {isRunning ? "RUNNING" : isPaused ? "PAUSED" : examStatus}
                </span>
              </div>
              <div
                style={{
                  marginTop: 5,
                  fontSize: 24,
                  fontWeight: 900,
                  fontFamily: "'JetBrains Mono', monospace",
                  letterSpacing: 0.5,
                  color: isLowTime ? C.amber : isPaused ? C.amber : C.text,
                }}
              >
                {sessionTimerText}
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                Duration: {baseDurationMinutes} min
                {extensionMinutes !== 0
                  ? ` (${extensionMinutes > 0 ? "+" : ""}${extensionMinutes} min)`
                  : ""}
              </div>
            </div>

            <button
              type="button"
              disabled={!isRunning}
              onClick={() => setTimeMenuOpen((open) => !open)}
              style={{
                height: 38,
                padding: "0 13px",
                borderRadius: 10,
                border: `1px solid ${timeMenuOpen ? C.blue : C.line}`,
                background: isRunning ? "rgba(91,140,255,0.16)" : C.panel,
                color: isRunning ? "#dbe8ff" : C.muted,
                fontWeight: 800,
                fontSize: 12,
                cursor: isRunning ? "pointer" : "not-allowed",
                opacity: isRunning ? 1 : 0.55,
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
              }}
            >
              <span>Adjust Time</span>
              <span style={{ fontSize: 14, lineHeight: 1 }}>±</span>
            </button>

            {timeMessage && (
              <div
                style={{
                  width: "100%",
                  fontSize: 11.5,
                  color: C.green,
                  fontWeight: 700,
                }}
              >
                {timeMessage}
              </div>
            )}

            {timeMenuOpen && (
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 8px)",
                  right: 0,
                  zIndex: 120,
                  width: 268,
                  padding: 12,
                  borderRadius: 13,
                  background: C.panel,
                  border: `1px solid ${C.line}`,
                  boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
                }}
              >
                <div
                  style={{
                    color: C.text,
                    fontSize: 12.5,
                    fontWeight: 800,
                    marginBottom: 8,
                  }}
                >
                  Adjust interview session time
                </div>

                <div
                  style={{
                    color: C.muted,
                    fontSize: 9.5,
                    fontWeight: 800,
                    letterSpacing: 0.6,
                    textTransform: "uppercase",
                    marginBottom: 6,
                  }}
                >
                  Add time
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3,1fr)",
                    gap: 6,
                  }}
                >
                  {[5, 10, 15].map((m) => (
                    <button
                      key={`add-${m}`}
                      type="button"
                      disabled={timeBusy}
                      onClick={() => void adjustTime("add", m)}
                      style={{
                        height: 34,
                        borderRadius: 8,
                        border: `1px solid ${C.blue}66`,
                        background: "rgba(91,140,255,0.14)",
                        color: "#9ec0ff",
                        cursor: timeBusy ? "wait" : "pointer",
                        fontWeight: 800,
                      }}
                    >
                      +{m}m
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={addMinutesInput}
                    disabled={timeBusy}
                    onChange={(e) => setAddMinutesInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void adjustTime("add", addMinutesInput);
                    }}
                    placeholder="Custom min"
                    style={{
                      width: 0,
                      flex: 1,
                      height: 34,
                      padding: "0 9px",
                      borderRadius: 8,
                      border: `1px solid ${C.line}`,
                      background: C.bg,
                      color: C.text,
                      outline: "none",
                    }}
                  />
                  <button
                    type="button"
                    disabled={timeBusy || !addMinutesInput}
                    onClick={() => void adjustTime("add", addMinutesInput)}
                    style={{
                      border: 0,
                      borderRadius: 8,
                      padding: "0 12px",
                      background: C.blue,
                      color: "#fff",
                      fontWeight: 800,
                      cursor: timeBusy || !addMinutesInput ? "not-allowed" : "pointer",
                      opacity: timeBusy || !addMinutesInput ? 0.55 : 1,
                    }}
                  >
                    Add
                  </button>
                </div>

                <div style={{ height: 1, background: C.line, margin: "11px 0" }} />

                <div
                  style={{
                    color: C.muted,
                    fontSize: 9.5,
                    fontWeight: 800,
                    letterSpacing: 0.6,
                    textTransform: "uppercase",
                    marginBottom: 6,
                  }}
                >
                  Reduce time
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3,1fr)",
                    gap: 6,
                  }}
                >
                  {[1, 5, 10].map((m) => {
                    const tooLarge = m * 60000 >= sessionRemainingMs;
                    return (
                      <button
                        key={`reduce-${m}`}
                        type="button"
                        disabled={timeBusy || tooLarge}
                        onClick={() => void adjustTime("reduce", m)}
                        style={{
                          height: 34,
                          borderRadius: 8,
                          border: `1px solid ${C.red}66`,
                          background: "rgba(255,71,87,0.14)",
                          color: "#ff9aa3",
                          cursor: timeBusy || tooLarge ? "not-allowed" : "pointer",
                          opacity: tooLarge ? 0.45 : 1,
                          fontWeight: 800,
                        }}
                      >
                        -{m}m
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={reduceMinutesInput}
                    disabled={timeBusy}
                    onChange={(e) => setReduceMinutesInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter")
                        void adjustTime("reduce", reduceMinutesInput);
                    }}
                    placeholder="Custom min"
                    style={{
                      width: 0,
                      flex: 1,
                      height: 34,
                      padding: "0 9px",
                      borderRadius: 8,
                      border: `1px solid ${C.red}55`,
                      background: C.bg,
                      color: C.text,
                      outline: "none",
                    }}
                  />
                  <button
                    type="button"
                    disabled={timeBusy || !reduceMinutesInput}
                    onClick={() => void adjustTime("reduce", reduceMinutesInput)}
                    style={{
                      border: 0,
                      borderRadius: 8,
                      padding: "0 12px",
                      background: C.red,
                      color: "#fff",
                      fontWeight: 800,
                      cursor:
                        timeBusy || !reduceMinutesInput ? "not-allowed" : "pointer",
                      opacity: timeBusy || !reduceMinutesInput ? 0.55 : 1,
                    }}
                  >
                    Reduce
                  </button>
                </div>

                {extensionMinutes !== 0 && (
                  <div style={{ marginTop: 9, color: C.muted, fontSize: 10.5 }}>
                    Net adjustment this session:{" "}
                    {extensionMinutes > 0 ? "+" : ""}
                    {extensionMinutes} min
                  </div>
                )}
              </div>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3,1fr)",
              gap: 10,
            }}
          >
            <Stat n={wcount} t="Warnings" c={C.amber} />
            <Stat n={`${vcount}/${threshold || "—"}`} t="Active violations" c={C.red} />
            <Stat n={violations.length} t="Evidence" c={C.blue} />
          </div>

          <section
            style={{
              background: C.panel,
              border: `1px solid ${C.line}`,
              borderRadius: 16,
              overflow: "hidden",
              height: 440,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {chatReady ? (
              <ChatWindow
                examId={examId}
                assessmentId={assessmentId}
                candidateId={candidateId}
                selectedUserName={candidateName}
                title={`Chat with ${candidateName || "candidate"}`}
                conversationType="PRIVATE"
                allowConversationSwitch={false}
                embedded={true}
                theme={CHAT_THEME}
              />
            ) : (
              <div
                style={{
                  margin: "auto",
                  padding: 20,
                  color: C.muted,
                  fontSize: 13,
                  textAlign: "center",
                  lineHeight: 1.5,
                }}
              >
                <b style={{ display: "block", color: C.text, marginBottom: 6 }}>
                  Private Interview Chat
                </b>
                Chat will connect automatically once the candidate enters the
                interview room.
              </div>
            )}
          </section>
        </div>
      </div>

      <section
        style={{
          background: C.panel,
          border: `1px solid ${C.line}`,
          borderRadius: 16,
          padding: 16,
        }}
      >
        <h3 style={{ marginTop: 0 }}>Violation evidence review</h3>
        <p style={{ color: C.muted, marginTop: -4 }}>
          Review the captured frame before accepting or rejecting each violation.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(330px,1fr))",
            gap: 14,
          }}
        >
          {violations.map((v, i) => {
            const id = v.violationid || v.violation_id || i,
              rs = String(
                pick(v.reviewstatus, v.review_status, "PENDING")
              ).toUpperCase(),
              available = Boolean(
                pick(
                  v.evidenceavailable,
                  v.evidence_available,
                  v.evidenceobject,
                  v.evidence_object,
                  false
                )
              ),
              src = images[id];
            return (
              <article
                key={id}
                style={{
                  background: C.card,
                  border: `1px solid ${
                    rs === "ACCEPTED"
                      ? C.green
                      : rs === "REJECTED"
                      ? C.red
                      : C.line
                  }`,
                  borderRadius: 13,
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    height: 210,
                    background: "#020617",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {src ? (
                    <img
                      src={src}
                      alt="Violation evidence"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                      }}
                    />
                  ) : (
                    <div style={{ color: C.muted, textAlign: "center" }}>
                      {loadingImages[id]
                        ? "Loading evidence..."
                        : available
                        ? "Evidence could not be loaded"
                        : "No evidence captured"}
                    </div>
                  )}
                </div>
                <div style={{ padding: 14 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <b style={{ color: C.amber }}>
                      {title(
                        pick(v.issue, v.detail, v.detectiontype, v.detection_type)
                      )}
                    </b>
                    <span style={{ fontSize: 11, color: C.muted }}>
                      {pick(v.createdat, v.created_at, v.timestamp)
                        ? new Date(
                            pick(v.createdat, v.created_at, v.timestamp)
                          ).toLocaleString()
                        : ""}
                    </span>
                  </div>
                  <p style={{ color: C.muted, minHeight: 38 }}>
                    {pick(v.message, v.detail, "Violation detected")}
                  </p>
                  <div style={{ fontSize: 12 }}>
                    Confidence: <b>{Number(v.confidence || 0).toFixed(2)}</b> ·
                    Review:{" "}
                    <b
                      style={{
                        color:
                          rs === "ACCEPTED"
                            ? C.green
                            : rs === "REJECTED"
                            ? C.red
                            : C.amber,
                      }}
                    >
                      {rs}
                    </b>
                  </div>
                  {pick(v.reviewreason, v.review_reason) && (
                    <div style={{ fontSize: 12, color: C.muted, marginTop: 5 }}>
                      Reason: {pick(v.reviewreason, v.review_reason)}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                    <button
                      style={btn(C.green)}
                      disabled={!!busy || rs === "ACCEPTED"}
                      onClick={() => review(v, "ACCEPTED")}
                    >
                      Accept evidence
                    </button>
                    <button
                      style={btn(C.red)}
                      disabled={!!busy || rs === "REJECTED"}
                      onClick={() => review(v, "REJECTED")}
                    >
                      Reject evidence
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section
        style={{
          background: C.panel,
          border: `1px solid ${C.line}`,
          borderRadius: 16,
          padding: 16,
        }}
      >
        <h3 style={{ marginTop: 0 }}>Warnings ({warnings.length})</h3>
        <div style={{ maxHeight: 420, overflow: "auto", display: "grid", gap: 8 }}>
          {warnings.map((w, i) => (
            <div
              key={w.warningid || w.warning_id || i}
              style={{
                background: C.card,
                borderLeft: `3px solid ${C.amber}`,
                padding: 11,
                borderRadius: 8,
              }}
            >
              <b>
                {title(
                  pick(w.issue, w.detail, w.detectiontype, w.detection_type)
                )}
              </b>
              <div style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>
                {pick(w.message, w.detail, "Warning detected")}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ n, t, c }) {
  return (
    <div
      style={{
        background: C.card,
        border: `1px solid ${c}55`,
        borderRadius: 12,
        padding: 13,
      }}
    >
      <div style={{ fontSize: 11, color: C.muted }}>{t}</div>
      <div style={{ fontSize: 24, fontWeight: 900, color: c, marginTop: 5 }}>
        {n}
      </div>
    </div>
  );
}
