import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import useSocket, { getSocket } from "../../hooks/useSocket";
import { LocationMap } from "../../components/interview/InterviewLocation";
import InterviewLiveMonitor from "../../components/interview/InterviewLiveMonitor";
const API = "http://localhost:3000";
const ALL_PROJECTS_ID = "ALL";
const C = {
  bg: "#080d1a",
  panel: "#101625",
  card: "#151d31",
  line: "#2a3653",
  text: "#f5f7ff",
  muted: "#9da8c3",
  blue: "#6687ff",
  pink: "#ed55c7",
  ok: "#46d39a",
  warn: "#ffc66d",
};

export default function InterviewCandidates({ interview, onBack }) {
  const { accessToken } = useAuthStore();
  const socket = useSocket(accessToken);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );
  const [rows, setRows] = useState([]),
    [users, setUsers] = useState([]),
    [chosen, setChosen] = useState([]);
  const [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  const [opened, setOpened] = useState(null),
    [starting, setStarting] = useState(false),
    [controlBusy, setControlBusy] = useState(false),
    [notice, setNotice] = useState("");

  const projectId = String(interview?.project_id || "").trim();
  const isProjectScoped =
    Boolean(projectId) &&
    projectId.toUpperCase() !== ALL_PROJECTS_ID &&
    !interview?.is_global;
  const projectLabel =
    interview?.project_name || (isProjectScoped ? projectId : "All Projects");

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const a = await axios.get(
        `${API}/api/interviews/${interview.interview_id}/candidates`,
        { headers },
      );
      const assignedRows = Array.isArray(a.data)
        ? a.data
        : a.data?.candidates || [];
      setRows(assignedRows);

      // Only load eligible candidates if this interview has no assigned candidate yet (legacy fallback)
      if (assignedRows.length === 0) {
        try {
          if (isProjectScoped) {
            const b = await axios.get(
              `${API}/api/projects/${projectId}/eligible/TemporaryCandidate`,
              { headers },
            );
            setUsers(Array.isArray(b.data) ? b.data : b.data?.users || []);
          } else {
            const b = await axios.get(
              `${API}/api/interviews/eligible-candidates`,
              { headers },
            );
            const groups = Array.isArray(b.data?.groups) ? b.data.groups : [];
            const flat = [];
            const seen = new Set();
            for (const g of groups) {
              for (const c of g.candidates || []) {
                if (c.id && !seen.has(c.id)) {
                  seen.add(c.id);
                  flat.push({ user_id: c.id, name: c.name, email: c.email });
                }
              }
            }
            setUsers(flat);
          }
        } catch {
          setUsers([]);
        }
      } else {
        setUsers([]);
        setChosen([]);
      }
    } catch (e) {
      setError(
        e.response?.data?.detail || "Unable to load interview candidates.",
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, [interview.interview_id, isProjectScoped, projectId, headers]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleAssignmentUpdate = (payload) => {
      if (!payload?.assignment_id) return;
      if (
        payload.interview_id &&
        String(payload.interview_id) !== String(interview.interview_id)
      ) {
        return;
      }

      setRows((prev) => {
        const idx = prev.findIndex(
          (item) => item.assignment_id === payload.assignment_id,
        );
        if (idx >= 0) {
          return prev.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  ...payload,
                  candidate: payload.candidate || item.candidate,
                }
              : item,
          );
        }
        return [payload, ...prev];
      });

      setOpened((current) =>
        current && current.assignment_id === payload.assignment_id
          ? {
              ...current,
              ...payload,
              candidate: payload.candidate || current.candidate,
            }
          : current,
      );
    };

    const handleReconnect = () => {
      load({ silent: true });
    };

    socket.on("interview_assignment_updated", handleAssignmentUpdate);
    socket.on("interview_assignment_created", handleAssignmentUpdate);
    socket.on("interview_status_updated", handleAssignmentUpdate);
    socket.on("connect", handleReconnect);

    return () => {
      socket.off("interview_assignment_updated", handleAssignmentUpdate);
      socket.off("interview_assignment_created", handleAssignmentUpdate);
      socket.off("interview_status_updated", handleAssignmentUpdate);
      socket.off("connect", handleReconnect);
    };
  }, [socket, interview.interview_id, load]);
  const [admission, setAdmission] = useState(null);
  const [locationInfo, setLocationInfo] = useState(null);
  const [reasonDrafts, setReasonDrafts] = useState({});
  useEffect(() => {
    if (!opened?.assignment_id) return;
    let live = true;
    const loadLocation = async () => {
      try {
        const r = await axios.get(
          `${API}/api/interviews/assignments/${opened.assignment_id}/location`,
          { headers },
        );
        if (live) setLocationInfo(r.data);
      } catch (e) {
        console.warn("Location unavailable", e);
      }
    };
    loadLocation();
    const timer = setInterval(loadLocation, 5000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [opened?.assignment_id, accessToken]);
  const [reasonBusy, setReasonBusy] = useState(false);
  useEffect(() => {
    if (!opened?.assignment_id) return;
    let alive = true;
    const poll = async () => {
      try {
        const r = await axios.get(
          `${API}/api/interviews/assignments/${opened.assignment_id}/admission`,
          { headers },
        );
        if (alive) setAdmission(r.data);
      } catch (e) {
        if (alive) console.error("Admission polling failed", e);
      }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [opened?.assignment_id, accessToken]);
  const decideAdmission = async (decision) => {
    if (!opened) return;
    setControlBusy(true);
    try {
      await axios.post(
        `${API}/api/interviews/assignments/${opened.assignment_id}/admission-decision`,
        { decision },
        { headers },
      );
      setAdmission((x) => ({
        ...x,
        admission_status: decision === "APPROVE" ? "APPROVED" : "REJECTED",
      }));
      setNotice(
        decision === "APPROVE"
          ? "Candidate entry approved."
          : "Candidate entry declined.",
      );
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setControlBusy(false);
    }
  };
  const saveReentryReason = async (requestNumber) => {
    const reason = String(reasonDrafts[requestNumber] || "").trim();
    if (reason.length < 5) {
      setError("Enter the candidate's explanation (at least 5 characters).");
      return;
    }
    if (!opened) return;
    setReasonBusy(true);
    setError("");
    try {
      await axios.patch(
        `${API}/api/interviews/assignments/${opened.assignment_id}/reentry/${requestNumber}/reason`,
        { reason },
        { headers },
      );
      const response = await axios.get(
        `${API}/api/interviews/assignments/${opened.assignment_id}/admission`,
        { headers },
      );
      setAdmission(response.data);
      setNotice(`Reason saved for re-entry #${requestNumber}.`);
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    } finally {
      setReasonBusy(false);
    }
  };
  const assigned = useMemo(
    () => new Set(rows.map((x) => x.candidate_id)),
    [rows],
  );
  const available = users.filter((x) => !assigned.has(x.user_id || x.userid));
  const assign = async () => {
    if (!chosen.length) return;
    setSaving(true);
    setError("");
    try {
      await axios.post(
        `${API}/api/interviews/${interview.interview_id}/assign`,
        { candidate_ids: chosen },
        { headers },
      );
      setChosen([]);
      await load();
    } catch (e) {
      setError(e.response?.data?.detail || "Candidate assignment failed.");
    } finally {
      setSaving(false);
    }
  };
  const start = async () => {
    if (!opened) return;
    setStarting(true);
    setError("");
    setNotice("");

    try {
      const socket = getSocket();

      if (!socket)
        throw new Error(
          "Interview socket is unavailable. Reload the dashboard.",
        );

      if (!socket.connected) {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error("Interview socket connection timed out.")),
            10000,
          );

          socket.once("connect", () => {
            clearTimeout(timer);
            resolve();
          });

          socket.connect();
        });
      }

      // Persist STARTED before notifying the candidate.
      await axios.post(
        `${API}/api/interviews/assignments/${opened.assignment_id}/status`,
        { status: "STARTED" },
        { headers },
      );
      // Bridge exam is started by interview status endpoint.

      // Only notify the candidate after backend persistence succeeds.
      await new Promise((resolve, reject) => {
        socket
          .timeout(12000)
          .emit(
            "start_interview",
            { assignment_id: opened.assignment_id },
            (ackError, ack) => {
              if (ackError) {
                reject(
                  new Error(
                    "Interview server did not acknowledge the start request.",
                  ),
                );
                return;
              }

              if (!ack?.success) {
                reject(
                  new Error(
                    ack?.error || "Interview start was rejected by the server.",
                  ),
                );
                return;
              }

              resolve(ack);
            },
          );
      });

      setOpened((current) => ({
        ...current,
        interview_status: "STARTED",
      }));

      setNotice(
        "Interview started. Candidate is being moved into the live interview.",
      );
      setTimeout(load, 700);
    } catch (e) {
      setError(
        e.response?.data?.detail ||
          e.message ||
          "Unable to start the interview.",
      );
    } finally {
      setStarting(false);
    }
  };
  const control = async (action) => {
    if (!opened) return;
    setControlBusy(true);
    setError("");
    setNotice("");
    try {
      const socket = getSocket();
      if (!socket?.connected)
        throw new Error(
          "Interview socket is disconnected. Reopen the dashboard.",
        );
      const nextStatus =
        action === "pause"
          ? "PAUSED"
          : action === "resume"
            ? "STARTED"
            : "COMPLETED";

      // Persist the authoritative interview state first.
      await axios.post(
        `${API}/api/interviews/assignments/${opened.assignment_id}/status`,
        { status: nextStatus },
        { headers },
      );

      // Notify the candidate after persistence succeeds.
      socket.emit("interview_control", {
        assignment_id: opened.assignment_id,
        action,
      });
      const status =
        action === "pause"
          ? "PAUSED"
          : action === "resume"
            ? "STARTED"
            : "COMPLETED";
      setOpened((current) => ({ ...current, interview_status: status }));
      setNotice(
        action === "terminate"
          ? "Interview terminated."
          : `Interview ${action} command sent.`,
      );
      if (action === "terminate") setTimeout(() => setOpened(null), 900);
    } catch (e) {
      setError(e.message || "Interview control failed.");
    } finally {
      setControlBusy(false);
    }
  };

  if (opened) {
    const c = opened.candidate || {};
    const name = c.name || c.full_name || "Candidate";
    const state = String(opened.interview_status || "SCHEDULED").toUpperCase();
    return (
      <main style={s.page}>
        <header style={s.header}>
          <button
            style={s.back}
            onClick={() => {
              setOpened(null);
              setError("");
              setNotice("");
              load();
            }}
          >
            ← Candidate list
          </button>
          <div>
            <h1 style={s.title}>Interview Monitoring Dashboard</h1>
            <p style={s.subtitle}>
              {interview.name} · {opened.assignment_id}
            </p>
          </div>
        </header>
        <section style={s.dashboard}>
          <div style={s.panel}>
            <div style={s.profile}>
              {opened.profile_picture_url ? (
                <img
                  src={opened.profile_picture_url}
                  alt="Candidate"
                  style={s.photoLarge}
                />
              ) : (
                <div style={s.photoLargeFallback}>
                  {name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h2 style={{ margin: "0 0 5px" }}>{name}</h2>
                <div style={s.small}>{c.email || "Email unavailable"}</div>
                <span
                  style={{
                    ...s.badge,
                    ...(state === "STARTED"
                      ? s.badgeLive
                      : state === "PAUSED"
                        ? s.badgePaused
                        : state === "COMPLETED"
                          ? s.badgeDone
                          : s.badgePending),
                  }}
                >
                  {state === "STARTED" ? "● LIVE" : state}
                </span>
              </div>
            </div>
            <div style={s.details}>
              <div>
                <span>Interview</span>
                <b>{interview.name}</b>
              </div>
              <div>
                <span>Project</span>
                <b>{projectLabel}</b>
              </div>
              <div>
                <span>Session</span>
                <b>
                  {opened.selected_session_id ||
                    opened.session?.session_id ||
                    "—"}
                </b>
              </div>
              <div>
                <span>Scheduled</span>
                <b>
                  {opened.scheduled_start_at
                    ? new Date(opened.scheduled_start_at).toLocaleString()
                    : "—"}
                </b>
              </div>
              <div>
                <span>Profile setup</span>
                <b>{opened.profile_setup_status || "—"}</b>
              </div>
              <div>
                <span>Assignment</span>
                <b>{opened.assignment_id}</b>
              </div>
            </div>
            <section
              style={{
                marginTop: 18,
                padding: 15,
                border: `1px solid ${C.line}`,
                borderRadius: 12,
                background: C.card,
              }}
            >
              <h3>Candidate location verification</h3>
              <b
                style={{
                  color:
                    locationInfo?.verification?.status === "MATCH"
                      ? C.ok
                      : locationInfo?.verification?.status === "MISMATCH"
                        ? "#fb7185"
                        : C.warn,
                }}
              >
                {locationInfo?.verification?.status === "MATCH"
                  ? "Same location"
                  : locationInfo?.verification?.status === "MISMATCH"
                    ? "Different location"
                    : "Unable to verify"}
              </b>
              <p style={s.small}>
                Distance:{" "}
                {locationInfo?.verification?.distance_meters ?? "Unavailable"} m
                · Tolerance: 200 m. Informational only.
              </p>
              <h4>Setup location</h4>
              <LocationMap point={locationInfo?.setup_location} />
              <h4>Interview entry location</h4>
              <LocationMap point={locationInfo?.entry_location} />
            </section>
            <div style={s.controls}>
              <button
                style={s.primary}
                disabled={
                  starting ||
                  controlBusy ||
                  ["STARTED", "PAUSED", "COMPLETED"].includes(state)
                }
                onClick={start}
              >
                {starting
                  ? "Starting..."
                  : state === "STARTED"
                    ? "● Interview Live"
                    : state === "PAUSED"
                      ? "Interview Paused"
                      : state === "COMPLETED"
                        ? "Interview Completed"
                        : "Start Interview"}
              </button>
              <button
                style={s.secondary}
                disabled={controlBusy || state !== "STARTED"}
                onClick={() => control("pause")}
              >
                Pause
              </button>
              <button
                style={s.secondary}
                disabled={controlBusy || state !== "PAUSED"}
                onClick={() => control("resume")}
              >
                Resume
              </button>
              <button
                style={s.danger}
                disabled={controlBusy || state === "COMPLETED"}
                onClick={() => control("terminate")}
              >
                Terminate
              </button>
            </div>
            {admission?.admission_status === "REJOIN_PENDING" && (
              <div
                style={{
                  marginTop: 18,
                  padding: 16,
                  border: "1px solid #fbbf24",
                  borderRadius: 12,
                  background: "#352819",
                }}
              >
                <h3 style={{ margin: "0 0 8px" }}>
                  Candidate requests to rejoin
                </h3>
                <p>
                  Temporary Candidate is waiting for your permission to enter.
                </p>
                <p>
                  Allow the candidate to rejoin first. Ask for the explanation
                  during the live interview and record it afterward.
                </p>
                <p>
                  Request #
                  {admission.pending_request?.request_number ||
                    admission.request_count}{" "}
                  · Successful re-entries: {admission.successful_reentries || 0}
                </p>
                <button
                  style={s.primary}
                  disabled={controlBusy}
                  onClick={() => decideAdmission("APPROVE")}
                >
                  Allow Entry
                </button>{" "}
                <button
                  style={s.danger}
                  disabled={controlBusy}
                  onClick={() => decideAdmission("REJECT")}
                >
                  Reject
                </button>
              </div>
            )}
            <div
              style={{
                marginTop: 14,
                padding: 14,
                background: C.card,
                borderRadius: 10,
              }}
            >
              <b>Re-entry history</b>
              <div style={s.small}>
                Requests: {admission?.request_count || 0} · Successful
                re-entries: {admission?.successful_reentries || 0} · Reasons
                pending: {admission?.reasons_pending || 0}
              </div>
              {(admission?.request_history || []).slice(0, 15).map((x) => (
                <div
                  key={x.request_number}
                  style={{
                    padding: 12,
                    marginTop: 10,
                    border: `1px solid ${C.line}`,
                    borderRadius: 10,
                  }}
                >
                  <b>
                    Re-entry #{x.request_number} · {x.status}
                  </b>
                  {x.status === "APPROVED" && x.reason_status !== "RECORDED" ? (
                    <div style={{ marginTop: 10 }}>
                      <p style={s.small}>
                        Candidate admitted. Ask why the previous session ended,
                        then record the explanation.
                      </p>
                      <textarea
                        rows={3}
                        value={reasonDrafts[x.request_number] || ""}
                        onChange={(e) =>
                          setReasonDrafts((d) => ({
                            ...d,
                            [x.request_number]: e.target.value,
                          }))
                        }
                        placeholder="Reason provided verbally by the candidate"
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: 10,
                          borderRadius: 8,
                          background: C.bg,
                          color: C.text,
                          border: `1px solid ${C.line}`,
                        }}
                      />
                      <button
                        style={s.primary}
                        disabled={
                          reasonBusy ||
                          String(reasonDrafts[x.request_number] || "").trim()
                            .length < 5
                        }
                        onClick={() => saveReentryReason(x.request_number)}
                      >
                        Save Reason
                      </button>
                    </div>
                  ) : (
                    <p style={s.small}>
                      {x.reason_status === "RECORDED"
                        ? `Recorded reason: ${x.reason}`
                        : x.status === "REJECTED"
                          ? "Entry declined"
                          : "Awaiting admission"}
                    </p>
                  )}
                </div>
              ))}
            </div>
            {notice && <p style={s.notice}>{notice}</p>}
            {error && <p style={s.error}>{error}</p>}
          </div>
          <div style={s.panel}>
            <h2 style={s.h2}>Live candidate monitoring</h2>
            <InterviewLiveMonitor assignmentId={opened.assignment_id} />
          </div>
        </section>
      </main>
    );
  }
  return (
    <main style={s.page}>
      <header style={s.header}>
        <button style={s.back} onClick={onBack}>
          ← Back
        </button>
        <div>
          <h1 style={s.title}>{interview.name}</h1>
          <p style={s.subtitle}>
            Project: {projectLabel} · Open the dedicated monitoring dashboard
            for this interview.
          </p>
        </div>
      </header>
      {error && <p style={s.error}>{error}</p>}
      <section style={s.layout}>
        {!loading && rows.length === 0 && (
          <div style={s.panel}>
            <h2 style={s.h2}>Assign temporary candidate</h2>
            <p style={{ ...s.small, margin: "-8px 0 14px" }}>
              {isProjectScoped
                ? `Select one active temporary candidate mapped to ${projectLabel}.`
                : "Select one active temporary candidate for this interview."}
            </p>
            {available.length === 0 ? (
              <p style={s.small}>
                {isProjectScoped
                  ? `No unassigned temporary candidates are mapped to ${projectLabel}.`
                  : "No unassigned temporary candidates available."}
              </p>
            ) : (
              <div style={s.checkGrid}>
                {available.map((u) => {
                  const uid = u.user_id || u.userid;
                  return (
                    <label key={uid} style={s.person}>
                      <input
                        type="radio"
                        name="interview-single-candidate"
                        checked={chosen[0] === uid}
                        onChange={() => setChosen([uid])}
                      />
                      <span>{u.name || u.full_name || u.email}</span>
                    </label>
                  );
                })}
              </div>
            )}
            <button
              style={s.primary}
              disabled={saving || !chosen.length}
              onClick={assign}
            >
              {saving ? "Assigning..." : "Assign candidate"}
            </button>
          </div>
        )}
        <div style={s.panel}>
          <h2 style={s.h2}>
            {rows.length <= 1
              ? "Assigned candidate"
              : `Assigned candidates (${rows.length})`}
          </h2>
          {loading ? (
            <p style={s.small}>Loading...</p>
          ) : (
            <div style={s.cards}>
              {rows.map((a) => {
                const c = a.candidate || {},
                  name = c.name || c.full_name || "Candidate",
                  done = a.profile_setup_status === "COMPLETED";
                return (
                  <article key={a.assignment_id} style={s.card}>
                    <div style={s.profile}>
                      {a.profile_picture_url ? (
                        <img
                          src={a.profile_picture_url}
                          alt="Candidate"
                          style={s.photo}
                        />
                      ) : (
                        <div style={s.photoFallback}>
                          {name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <b>{name}</b>
                        <div style={s.small}>{c.email || ""}</div>
                      </div>
                    </div>
                    <p style={s.small}>
                      Status: {a.interview_status || "SCHEDULED"}
                    </p>
                    <p style={s.small}>
                      Session: {a.selected_session_id || "Not selected"}
                    </p>
                    <p style={s.small}>
                      Scheduled:{" "}
                      {a.scheduled_start_at
                        ? new Date(a.scheduled_start_at).toLocaleString()
                        : "Not scheduled"}
                    </p>
                    <button
                      style={s.secondary}
                      disabled={!done}
                      onClick={() => {
                        setOpened(a);
                        setError("");
                        setNotice("");
                      }}
                    >
                      Open Interview
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
const s = {
  page: {
    minHeight: "100vh",
    background: C.bg,
    color: C.text,
    padding: "28px 34px",
    fontFamily: "Inter,Segoe UI,sans-serif",
  },
  header: { display: "flex", gap: 18, alignItems: "center", marginBottom: 24 },
  back: {
    padding: "11px 16px",
    borderRadius: 11,
    border: `1px solid ${C.line}`,
    background: C.panel,
    color: C.text,
    fontWeight: 700,
    cursor: "pointer",
  },
  title: { margin: 0, fontSize: 27 },
  subtitle: { margin: "6px 0 0", color: C.muted },
  layout: { display: "grid", gap: 20 },
  dashboard: {
    display: "grid",
    gridTemplateColumns: "minmax(300px,.9fr) minmax(440px,1.3fr)",
    gap: 18,
    alignItems: "start",
  },
  panel: {
    background: C.panel,
    border: `1px solid ${C.line}`,
    borderRadius: 17,
    padding: 21,
  },
  h2: { margin: "0 0 15px", fontSize: 20 },
  small: { color: C.muted, fontSize: 13 },
  checkGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))",
    gap: 10,
    marginBottom: 15,
  },
  person: {
    display: "flex",
    gap: 10,
    alignItems: "center",
    padding: 12,
    border: `1px solid ${C.line}`,
    borderRadius: 10,
    background: C.card,
  },
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))",
    gap: 14,
  },
  card: {
    padding: 16,
    border: `1px solid ${C.line}`,
    borderRadius: 14,
    background: C.card,
  },
  profile: { display: "flex", gap: 13, alignItems: "center" },
  photo: { width: 58, height: 58, borderRadius: "50%", objectFit: "cover" },
  photoFallback: {
    width: 58,
    height: 58,
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    background: "#273657",
    fontSize: 22,
    fontWeight: 800,
  },
  photoLarge: { width: 82, height: 82, borderRadius: 15, objectFit: "cover" },
  photoLargeFallback: {
    width: 82,
    height: 82,
    borderRadius: 15,
    display: "grid",
    placeItems: "center",
    background: "#273657",
    fontSize: 30,
    fontWeight: 800,
  },
  badge: {
    display: "inline-block",
    padding: "6px 12px",
    marginTop: 7,
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: ".5px",
  },
  badgeLive: {
    background: "#123d2b",
    color: "#55e6a5",
    border: "1px solid #269b65",
  },
  badgePaused: {
    background: "#453516",
    color: "#ffd477",
    border: "1px solid #b98b36",
  },
  badgeDone: {
    background: "#263044",
    color: "#b7c2d5",
    border: "1px solid #64748b",
  },
  badgePending: {
    background: "#243452",
    color: "#a9c8ff",
    border: "1px solid #4166a5",
  },
  details: { display: "grid", gap: 12, marginTop: 20 },
  controls: { display: "flex", gap: 9, flexWrap: "wrap", marginTop: 20 },
  primary: {
    padding: "11px 16px",
    border: 0,
    borderRadius: 10,
    background: `linear-gradient(90deg,${C.blue},${C.pink})`,
    color: "white",
    fontWeight: 800,
    cursor: "pointer",
  },
  secondary: {
    padding: "10px 14px",
    border: `1px solid ${C.blue}`,
    borderRadius: 10,
    background: "#182545",
    color: "white",
    fontWeight: 700,
    cursor: "pointer",
  },
  danger: {
    padding: "10px 14px",
    border: `1px solid #ff647c`,
    borderRadius: 10,
    background: "#3a1822",
    color: "#ffb6c2",
    fontWeight: 700,
    cursor: "pointer",
  },
  error: {
    padding: 11,
    borderRadius: 9,
    background: "#3a1822",
    color: "#ffb6c2",
  },
  notice: { color: C.ok, fontSize: 13 },
};
