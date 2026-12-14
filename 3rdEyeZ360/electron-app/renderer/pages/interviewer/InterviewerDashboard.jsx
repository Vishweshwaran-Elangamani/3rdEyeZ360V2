import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import useSocket from "../../hooks/useSocket";
import CreateInterview from "./CreateInterview";
import InterviewCandidates from "./InterviewCandidates";

const API = "http://localhost:3000";

export default function InterviewerDashboard() {
  const { accessToken, user } = useAuthStore();
  const socket = useSocket(accessToken);
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${accessToken}` }),
    [accessToken],
  );
  const [tab, setTab] = useState("interviews");
  const [items, setItems] = useState([]);
  const [today, setToday] = useState([]);
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState("list");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadInterviews = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const response = await axios.get(`${API}/api/interviews/mine`, {
          headers,
        });
        setItems(Array.isArray(response.data) ? response.data : []);
      } catch (e) {
        setError(e.response?.data?.detail || "Unable to load your interviews.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [headers],
  );

  const loadToday = useCallback(async () => {
    try {
      const response = await axios.get(`${API}/api/interviews/schedule/today`, {
        headers,
      });
      setToday(Array.isArray(response.data) ? response.data : []);
    } catch (e) {
      setError(e.response?.data?.detail || "Unable to load today's schedule.");
    }
  }, [accessToken]);

  useEffect(() => {
    loadInterviews();
  }, [loadInterviews]);
  useEffect(() => {
    if (tab === "today") loadToday();
  }, [tab, loadToday]);

  useEffect(() => {
    if (!socket) return undefined;
    const syncDashboard = () => {
      loadInterviews(true);
      if (tab === "today") loadToday();
    };
    socket.on("interview_assignment_updated", syncDashboard);
    socket.on("interview_assignment_created", syncDashboard);
    socket.on("interview_status_updated", syncDashboard);
    socket.on("connect", syncDashboard);
    return () => {
      socket.off("interview_assignment_updated", syncDashboard);
      socket.off("interview_assignment_created", syncDashboard);
      socket.off("interview_status_updated", syncDashboard);
      socket.off("connect", syncDashboard);
    };
  }, [socket, tab, loadInterviews, loadToday]);

  if (tab === "create") {
    return (
      <CreateInterview
        onBack={() => setTab("interviews")}
        onCreated={() => {
          setTab("interviews");
          loadInterviews();
        }}
      />
    );
  }

  const completed = items.reduce(
    (sum, item) => sum + (Number(item.setup_completed_count) || 0),
    0,
  );
  const assigned = items.reduce(
    (sum, item) => sum + (Number(item.candidate_count) || 0),
    0,
  );

  return (
    <div className="iv-shell">
      {/* ROLE_PAGE_SCROLL_FIX */}
      <style>{`
  html, body, #root {
    min-height: 100% !important;
    height: auto !important;
    overflow-y: auto !important;
    overflow-x: hidden !important;
  }
  body { margin: 0; }
`}</style>
      <style>{`
        *{box-sizing:border-box}.iv-shell{min-height:100vh;height:auto;overflow:visible;background:#080f20;color:#edf3ff;display:flex;font-family:Inter,Segoe UI,sans-serif}
        .iv-sidebar{width:248px;flex:0 0 248px;background:#101b32;border-right:1px solid #253451;padding:26px 18px;display:flex;flex-direction:column;gap:10px}
        .iv-brand{font-size:20px;font-weight:850;letter-spacing:.2px;padding:5px 10px 28px}.iv-brand span{color:#8da8ff}
        .iv-nav{width:100%;border:1px solid transparent;border-radius:12px;background:transparent;color:#aebbd5;text-align:left;padding:13px 14px;font-size:14px;font-weight:700;cursor:pointer}
        .iv-nav:hover,.iv-nav.active{background:#1a2a4b;border-color:#344b78;color:#fff}.iv-logout{margin-top:auto;color:#ff9aab}
        .iv-main{min-width:0;flex:1;height:auto;min-height:100vh;padding:34px clamp(18px,4vw,48px);overflow:visible}.iv-top{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:28px}
        .iv-eyebrow{color:#91a7d2;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1.5px}.iv-title{font-size:clamp(25px,3vw,34px);margin:7px 0 5px}.iv-sub{color:#9baac6;margin:0}
        .iv-user{border:1px solid #2b3d60;background:#111e37;border-radius:999px;padding:10px 15px;color:#cdd8f0;font-size:13px}
        .iv-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;margin-bottom:24px}.iv-stat,.iv-panel,.iv-card{background:#111d34;border:1px solid #263858;border-radius:18px}
        .iv-stat{padding:20px}.iv-stat small{display:block;color:#9baac6;font-weight:700}.iv-stat strong{display:block;font-size:29px;margin-top:8px}
        .iv-panel{padding:22px}.iv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,260px),1fr));gap:16px}
        .iv-card{padding:20px;cursor:pointer;transition:.18s}.iv-card:hover{transform:translateY(-2px);border-color:#6d8cff;background:#152442}
        .iv-card h3{margin:0 0 8px;font-size:18px}.iv-muted{color:#9baac6;font-size:13px}.iv-progress{height:8px;border-radius:20px;background:#263654;overflow:hidden;margin:17px 0 8px}.iv-progress span{display:block;height:100%;background:linear-gradient(90deg,#6287ff,#c16bfa)}
        .iv-row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}.iv-button{border:1px solid #3b5687;background:#1b2d50;color:#fff;border-radius:11px;padding:10px 14px;font-weight:750;cursor:pointer}
        .iv-list{display:grid;gap:10px}.iv-entry{display:flex;align-items:center;gap:14px;padding:14px;background:#14213b;border:1px solid #293b5d;border-radius:13px;flex-wrap:wrap}
        .iv-avatar{width:42px;height:42px;border-radius:50%;object-fit:cover;background:#2b3e65;display:grid;place-items:center;font-weight:800}.iv-entry-name{flex:1;min-width:130px}
        .iv-empty,.iv-error{padding:25px;border:1px dashed #3a4c6d;border-radius:14px;color:#aebbd5;text-align:center}.iv-error{border-color:#8f4054;color:#ffb6c2}
        @media(max-width:760px){.iv-shell{display:block}.iv-sidebar{width:100%;padding:12px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;position:sticky;top:0;z-index:5}.iv-brand{grid-column:1/-1;padding:4px 8px 8px}.iv-nav{padding:10px 6px;text-align:center;font-size:11px}.iv-logout{margin:0}.iv-main{padding:22px 14px}.iv-stats{grid-template-columns:1fr 1fr}.iv-stat:last-child{grid-column:1/-1}.iv-top{align-items:flex-start;flex-direction:column}.iv-user{display:none}}
        @media(max-width:420px){.iv-stats{grid-template-columns:1fr}.iv-stat:last-child{grid-column:auto}.iv-panel{padding:14px}}
      `}</style>

      <aside className="iv-sidebar">
        <div className="iv-brand">
          3rdEyeZ<span>360</span>
          <br />
          <small style={{ color: "#91a7d2", fontSize: 11 }}>
            INTERVIEW WORKSPACE
          </small>
        </div>
        <button
          className={`iv-nav ${tab === "interviews" ? "active" : ""}`}
          onClick={() => {
            setSelected(null);
            setTab("interviews");
          }}
        >
          ▦ &nbsp; My Interviews
        </button>
        <button
          className={`iv-nav ${tab === "create" ? "active" : ""}`}
          onClick={() => setTab("create")}
        >
          ＋ &nbsp; Create Interview
        </button>
        <button
          className={`iv-nav ${tab === "today" ? "active" : ""}`}
          onClick={() => {
            setSelected(null);
            setTab("today");
          }}
        >
          ◷ &nbsp; Today's Schedule
        </button>
        <button
          className="iv-nav iv-logout"
          onClick={() => {
            useAuthStore.getState().clearAuth();
            window.location.hash = "";
            window.location.reload();
          }}
        >
          ↪ &nbsp; Logout
        </button>
      </aside>

      <main className="iv-main">
        <header className="iv-top">
          <div>
            <div className="iv-eyebrow">Interviewer workspace</div>
            <h1 className="iv-title">
              {tab === "today"
                ? "Today's Interviews"
                : selected
                  ? selected.name
                  : "My Interviews"}
            </h1>
            <p className="iv-sub">
              Manage interview sessions and candidate readiness.
            </p>
          </div>
          <div className="iv-user">
            {user?.name || user?.email || "Interviewer"}
          </div>
        </header>

        {error && (
          <div className="iv-error" style={{ marginBottom: 18 }}>
            {error}
          </div>
        )}

        {selected && tab === "interviews" ? (
          <InterviewCandidates
            interview={selected}
            onBack={() => setSelected(null)}
          />
        ) : null}

        {tab === "interviews" && !selected && (
          <>
            <section className="iv-stats">
              <div className="iv-stat">
                <small>Total interviews</small>
                <strong>{items.length}</strong>
              </div>
              <div className="iv-stat">
                <small>Assigned candidates</small>
                <strong>{assigned}</strong>
              </div>
              <div className="iv-stat">
                <small>Profile setups completed</small>
                <strong>
                  {completed}/{assigned}
                </strong>
              </div>
            </section>
            <section className="iv-panel">
              <div className="iv-row">
                <div>
                  <h2 style={{ margin: "0 0 5px" }}>Your interviews</h2>
                  <span className="iv-muted">
                    Select an interview to view and manage candidates.
                  </span>
                </div>
                <button className="iv-button" onClick={loadInterviews}>
                  ↻ Refresh
                </button>
              </div>
              {loading ? (
                <div className="iv-empty">Loading interviews…</div>
              ) : items.length ? (
                <div className="iv-grid">
                  {items.map((item) => {
                    const total = Number(item.candidate_count) || 0;
                    const done = Number(item.setup_completed_count) || 0;
                    return (
                      <article
                        className="iv-card"
                        key={item.interview_id}
                        onClick={() => setSelected(item)}
                      >
                        <div className="iv-eyebrow">INTERVIEW</div>
                        <h3>{item.name}</h3>
                        <p className="iv-muted">
                          {String(item.session_type || "Interview").replaceAll(
                            "_",
                            " ",
                          )}
                        </p>
                        <div className="iv-progress">
                          <span
                            style={{
                              width: `${total ? Math.min(100, (done / total) * 100) : 0}%`,
                            }}
                          />
                        </div>
                        <div className="iv-row" style={{ margin: 0 }}>
                          <span className="iv-muted">
                            {done} of {total} profiles ready
                          </span>
                          <b style={{ color: "#9db4ff" }}>Open →</b>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="iv-empty">
                  No interviews have been assigned to you yet.
                </div>
              )}
            </section>
          </>
        )}

        {tab === "today" && (
          <section className="iv-panel">
            <div className="iv-row">
              <div>
                <h2 style={{ margin: "0 0 5px" }}>Today's schedule</h2>
                <span className="iv-muted">
                  Candidates scheduled for today.
                </span>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="iv-button" onClick={() => setView("list")}>
                  List
                </button>
                <button
                  className="iv-button"
                  onClick={() => setView("calendar")}
                >
                  Timeline
                </button>
                <button className="iv-button" onClick={loadToday}>
                  ↻
                </button>
              </div>
            </div>
            {today.length ? (
              view === "list" ? (
                <div className="iv-list">
                  {today.map((entry, index) => (
                    <div
                      className="iv-entry"
                      key={entry.assignment_id || index}
                    >
                      <img
                        className="iv-avatar"
                        src={entry.profile_picture_url || ""}
                        alt=""
                      />
                      <div className="iv-entry-name">
                        <b>{entry.candidate?.name || "Candidate"}</b>
                        <div className="iv-muted">
                          {entry.interview?.name || "Interview"}
                        </div>
                      </div>
                      <b>
                        {entry.scheduled_start_at
                          ? new Date(
                              entry.scheduled_start_at,
                            ).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Time pending"}
                      </b>
                      <span className="iv-muted">
                        {entry.interview_status || "SCHEDULED"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="iv-list">
                  {today.map((entry, index) => (
                    <div
                      className="iv-entry"
                      key={entry.assignment_id || index}
                    >
                      <b>
                        {entry.scheduled_start_at
                          ? new Date(entry.scheduled_start_at).toLocaleString()
                          : "Time pending"}
                      </b>
                      <span className="iv-entry-name">
                        {entry.candidate?.name} · {entry.interview?.name}
                      </span>
                      <span className="iv-muted">{entry.interview_status}</span>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="iv-empty">No interviews scheduled for today.</div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
