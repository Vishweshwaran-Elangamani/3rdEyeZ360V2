import React from "react";
import {
  GhostButton,
  GradientButton,
  LogoutButton,
  StatusPill,
  ThemeToggle,
  statusPillMeta,
} from "../ui";
import { formatDob } from "./interviewCandidateUtils";

const FILTER_CHIPS = [
  { key: "all", label: "All", tone: "accent" },
  { key: "ready", label: "Ready", tone: "success" },
  { key: "live", label: "Live", tone: "info" },
  { key: "pending", label: "Setup Pending", tone: "warning" },
  { key: "completed", label: "Completed", tone: "neutral" },
];

export function CandidateListView({
  theme,
  toggleTheme,
  interview,
  projectLabel,
  isProjectScoped,
  rows,
  available,
  chosen,
  setChosen,
  loading,
  saving,
  error,
  candidateSearch,
  setCandidateSearch,
  statusFilter,
  setStatusFilter,
  onBack,
  onRefresh,
  onAssign,
  onOpenCandidate,
  onOpenReport,
}) {
  const counts = {
    all: rows.length,
    ready: rows.filter((a) => a.profile_setup_status === "COMPLETED").length,
    live: rows.filter((a) =>
      ["STARTED", "PAUSED"].includes(String(a.interview_status || "").toUpperCase()),
    ).length,
    pending: rows.filter((a) => a.profile_setup_status !== "COMPLETED").length,
    completed: rows.filter((a) => String(a.interview_status || "").toUpperCase() === "COMPLETED")
      .length,
  };

  const query = candidateSearch.trim().toLowerCase();
  const filteredRows = rows.filter((a) => {
    const st = String(a.interview_status || "ASSIGNED").toUpperCase();
    const done = a.profile_setup_status === "COMPLETED";
    if (statusFilter === "ready" && !done) return false;
    if (statusFilter === "live" && !["STARTED", "PAUSED"].includes(st)) return false;
    if (statusFilter === "pending" && done) return false;
    if (statusFilter === "completed" && st !== "COMPLETED") return false;
    if (!query) return true;
    const c = a.candidate || {};
    return [c.name, c.full_name, c.email, a.assignment_id, a.selected_session_id, st]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  return (
    <div data-theme={theme} className="iv-cnd">
      <header className="iv-cnd__list-header">
        <GhostButton onClick={onBack} className="iv-cnd__back-btn">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Back
        </GhostButton>

        <div className="iv-cnd__title-group">
          <span className="iv-cnd__list-title">{interview.name}</span>
          <span className="iv-cnd__subtitle">
            {rows.length} candidate{rows.length !== 1 ? "s" : ""} • Project: {projectLabel}
          </span>
        </div>

        <div className="iv-cnd__list-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <GhostButton onClick={() => onOpenReport(null)}>Report</GhostButton>
          <GhostButton onClick={onRefresh}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refresh
          </GhostButton>
          <LogoutButton />
        </div>
      </header>

      <div className="iv-cnd__scroll">
        <div className="iv-cnd__container">
          {error ? (
            <div className="iv-cnd__list-error" role="alert">
              {error}
            </div>
          ) : null}

          {!loading && rows.length === 0 ? (
            <div className="iv-cnd__assign-card">
              <h2 className="iv-cnd__assign-title">Assign Temporary Candidate</h2>
              <p className="iv-cnd__assign-sub">
                {isProjectScoped
                  ? `Select one active temporary candidate mapped to ${projectLabel}.`
                  : "Select one active temporary candidate for this interview."}
              </p>

              {available.length === 0 ? (
                <div className="iv-cnd__assign-empty">
                  No unassigned temporary candidates available.
                </div>
              ) : (
                <div className="iv-cnd__assign-grid">
                  {available.map((user) => {
                    const uid = user.user_id || user.userid;
                    const isActive = chosen[0] === uid;
                    return (
                      <label
                        key={uid}
                        className={`iv-cnd__radio-card ${
                          isActive ? "iv-cnd__radio-card--active" : ""
                        }`}
                      >
                        <input
                          type="radio"
                          name="interview-single-candidate"
                          checked={isActive}
                          onChange={() => setChosen([uid])}
                          className="iv-cnd__radio-input"
                        />
                        <span>{user.name || user.full_name || user.email}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              <GradientButton disabled={saving || !chosen.length} onClick={onAssign}>
                {saving ? "Assigning..." : "Assign Candidate"}
              </GradientButton>
            </div>
          ) : null}

          <div className="iv-cnd__toolbar">
            <div className="iv-cnd__search-wrap">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="iv-cnd__search-icon">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                value={candidateSearch}
                onChange={(event) => setCandidateSearch(event.target.value)}
                placeholder="Search candidates by name, email, or session..."
                className="iv-cnd__search-input"
              />
            </div>

            <div className="iv-cnd__chips">
              {FILTER_CHIPS.map((chip) => {
                const isActive = statusFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setStatusFilter(chip.key)}
                    className={`iv-cnd__chip iv-cnd__chip--${chip.tone} ${
                      isActive ? "iv-cnd__chip--active" : ""
                    }`}
                  >
                    {chip.label}
                    <span className="iv-cnd__chip-count">{counts[chip.key]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="iv-cnd__loading">Loading assigned candidates...</div>
          ) : filteredRows.length === 0 ? (
            <div className="iv-cnd__empty">No candidates match the current filter.</div>
          ) : (
            <div className="iv-cnd__grid">
              {filteredRows.map((row, idx) => {
                const c = row.candidate || {};
                const name = c.name || c.full_name || "Candidate";
                const done = row.profile_setup_status === "COMPLETED";
                const st = String(row.interview_status || "ASSIGNED").toUpperCase();
                const meta = statusPillMeta(st);

                return (
                  <article
                    key={row.assignment_id}
                    className={`iv-cnd__card iv-cnd__card--${meta.tone}`}
                    style={{ "--card-delay": `${idx * 0.04}s` }}
                  >
                    <div className="iv-cnd__card-bar" aria-hidden="true" />

                    <div className="iv-cnd__card-head">
                      {row.profile_picture_url ? (
                        <img src={row.profile_picture_url} alt={name} className="iv-cnd__photo" />
                      ) : (
                        <div className="avatar-gradient iv-cnd__avatar">
                          {name.slice(0, 1).toUpperCase()}
                        </div>
                      )}

                      <div className="iv-cnd__card-identity">
                        <div className="iv-cnd__card-name">{name}</div>
                        <div className="iv-cnd__card-email">{c.email || "Email unavailable"}</div>
                      </div>

                      <StatusPill status={st} />
                    </div>

                    <div className="iv-cnd__info-grid">
                      <div className="iv-cnd__info-cell">
                        <div className="iv-cnd__info-label">Session</div>
                        <div className="iv-cnd__info-mono">
                          {row.selected_session_id || "Not selected"}
                        </div>
                      </div>

                      <div className="iv-cnd__info-cell">
                        <div className="iv-cnd__info-label">Scheduled</div>
                        <div className="iv-cnd__info-text">
                          {row.scheduled_start_at
                            ? new Date(row.scheduled_start_at).toLocaleString([], {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Not scheduled"}
                        </div>
                      </div>
                    </div>

                    <div className="iv-cnd__meta-tags">
                      {row.date_of_birth || c.date_of_birth ? (
                        <div className="iv-cnd__dob-tag">
                          DOB: {formatDob(row.date_of_birth || c.date_of_birth)}
                        </div>
                      ) : null}
                      {row.has_resume ? (
                        <div className="iv-cnd__resume-tag">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                          PDF Resume: {row.resume_filename || "Uploaded"}
                        </div>
                      ) : null}
                    </div>

                    <div className="iv-cnd__btn-row">
                      <GradientButton
                        disabled={!done}
                        onClick={() => onOpenCandidate(row)}
                        className="iv-cnd__open-btn"
                      >
                        {done ? "Open Interview" : "Awaiting Profile Setup"}
                        {done ? (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                          </svg>
                        ) : null}
                      </GradientButton>
                      <GhostButton
                        onClick={() => onOpenReport(row.assignment_id)}
                        className="iv-cnd__report-btn"
                      >
                        Report
                      </GhostButton>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
