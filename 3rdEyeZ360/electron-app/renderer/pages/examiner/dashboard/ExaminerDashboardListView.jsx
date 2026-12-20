import React, { useMemo, useState } from "react";
import { THEMES } from "../../../utils/theme";
import { normalizeProject } from "../utils/examinerUtils";
import {
  ThemeToggle,
  IconMorphButton,
  LogoutButton,
  GhostButton,
  GradientButton,
  StatOrb,
  ExamCard,
} from "../ui";
import { ExaminerProjectFilter } from "./ExaminerProjectFilter";
import "../../../styles/examiner/ExaminerDashboard.css";

function getGreeting(hour) {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Good night";
}

function getEmptyTitle({ search, statusFilter, total }) {
  if (search) return "No matching exams";
  if (statusFilter === "completed") return "No completed exams yet";
  if (statusFilter !== "active" && statusFilter !== "all") return `No ${statusFilter} exams`;
  return total === 0 ? "No exams yet" : "Nothing here right now";
}

export default function ExaminerDashboardListView({
  theme,
  toggleTheme,
  user,
  clock,
  exams,
  mappedProjects,
  loadingExams,
  pendingRequestCountsByExam,
  actions,
}) {
  const t = THEMES[theme] || THEMES.dark;
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("active");
  const [search, setSearch] = useState("");

  const availableProjects = useMemo(() => {
    const byId = new Map();
    for (const project of mappedProjects) {
      const normalized = normalizeProject(project);
      if (normalized) byId.set(normalized.project_id, normalized);
    }
    for (const exam of exams) {
      const id = String(exam.project_id || exam.projectid || "").trim();
      if (!id || id.toUpperCase() === "ALL") continue;
      const name = String(exam.project_name || exam.projectname || id).trim();
      if (!byId.has(id)) {
        byId.set(id, { project_id: id, projectid: id, project_name: name, projectname: name });
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      String(a.project_name).localeCompare(String(b.project_name)),
    );
  }, [mappedProjects, exams]);

  const projectExams = useMemo(
    () =>
      exams.filter((exam) => {
        const examProjectId = String(exam.project_id || exam.projectid || "").trim();
        const isCommon =
          !examProjectId ||
          examProjectId.toUpperCase() === "ALL" ||
          Boolean(exam.is_global || exam.isglobal);
        if (projectFilter === "ALL") return isCommon;
        return !isCommon && examProjectId === String(projectFilter);
      }),
    [exams, projectFilter],
  );

  const counts = useMemo(() => {
    const total = projectExams.length;
    const running = projectExams.filter((e) => String(e.status).toUpperCase() === "RUNNING").length;
    const published = projectExams.filter(
      (e) => String(e.status).toUpperCase() === "PUBLISHED",
    ).length;
    const completed = projectExams.filter((e) => {
      const s = String(e.status).toUpperCase();
      return s === "COMPLETED" || s === "TERMINATED";
    }).length;
    return { total, running, published, completed, active: total - completed };
  }, [projectExams]);

  const filteredExams = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projectExams.filter((exam) => {
      const s = String(exam.status).toUpperCase();
      const isCompleted = s === "COMPLETED" || s === "TERMINATED";
      if (statusFilter === "active" && isCompleted) return false;
      if (statusFilter === "running" && s !== "RUNNING") return false;
      if (statusFilter === "published" && s !== "PUBLISHED") return false;
      if (statusFilter === "draft" && s !== "DRAFT") return false;
      if (statusFilter === "completed" && !isCompleted) return false;
      if (!query) return true;
      return [exam.name, exam.status, exam.date, exam.starttime, exam.endtime]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
        .join(" ")
        .includes(query);
    });
  }, [projectExams, statusFilter, search]);

  const statusChips = [
    { key: "active", label: "Active", count: counts.active, tone: "accent" },
    { key: "running", label: "Running", count: counts.running, tone: "success" },
    { key: "published", label: "Published", count: counts.published, tone: "info" },
    { key: "completed", label: "Completed", count: counts.completed, tone: "neutral" },
    { key: "all", label: "All", count: counts.total, tone: "secondary" },
  ];

  const projectOptions = [
    { project_id: "ALL", project_name: "Common Assessments" },
    ...availableProjects,
  ];

  const greeting = getGreeting(clock.getHours());
  const timeText = clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateText = clock.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const orbTotal = Math.max(counts.total, 1);

  return (
    <div data-theme={theme} className="ex-dash">
      <div className="ex-dash__blob ex-dash__blob--primary" aria-hidden="true" />
      <div className="ex-dash__blob ex-dash__blob--secondary" aria-hidden="true" />

      <header className="ex-dash__header">
        <div className="ex-dash__brand-group">
          <div className="ex-dash__brand-text">
            <span className="ex-dash__brand-title">3rdEyeZ360</span>
            <span className="ex-dash__brand-subtitle">{user?.role || "Examiner"} Workspace</span>
          </div>
        </div>
        <div className="ex-dash__header-actions">
          {user?.name ? (
            <div className="ex-dash__user-pill">
              <div className="avatar-gradient ex-dash__avatar">
                {String(user.name).charAt(0).toUpperCase()}
              </div>
              <span className="ex-dash__user-name">{user.name}</span>
            </div>
          ) : null}
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <IconMorphButton refreshing={false} loading={loadingExams} onClick={actions.onRefresh} />
          <LogoutButton />
          <GradientButton onClick={actions.onCreate} className="ex-dash__create-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create Exam
          </GradientButton>
        </div>
      </header>

      <div className="ex-dash__scroll">
        <div className="ex-dash__container">
          <div className="ex-dash__hero-grid">
            <div className="ex-dash__hero-card">
              <div className="ex-dash__hero-glow" aria-hidden="true" />
              <div className="ex-dash__card-layer">
                <div className="ex-dash__date-kicker">
                  <span className="ex-dash__date-line" />
                  {dateText}
                </div>
                <h1 className="ex-dash__greeting">
                  {greeting}
                  {user?.name ? (
                    <span className="gradient-text">, {user.name.split(" ")[0]}</span>
                  ) : null}
                </h1>
                <p className="ex-dash__subtitle">
                  Create and monitor your exams, review candidate live-status, and handle re-entry
                  requests — all from one place.
                </p>
                <div className="ex-dash__badges">
                  <div className="ex-dash__badge">
                    <span className="ex-dash__live-dot" />
                    <span className="ex-dash__badge-text">Live monitoring active</span>
                  </div>
                  <div className="ex-dash__badge">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="ex-dash__badge-icon">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    <span className="ex-dash__badge-text">Secured proctoring</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="ex-dash__clock-card">
              <div className="ex-dash__clock-tint" aria-hidden="true" />
              <div className="ex-dash__card-layer">
                <div className="ex-dash__clock-label">Local Time</div>
                <div className="clock-gradient ex-dash__clock-time">{timeText}</div>
                <div className="ex-dash__clock-date">
                  {clock.toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="ex-dash__stats-grid">
            <StatOrb label="Total Exams" value={counts.total} total={orbTotal} color={t.accent} gradient={t.accentGradient} icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M9 10h6M9 14h4" /></svg>} />
            <StatOrb label="Running" value={counts.running} total={orbTotal} color={t.success} gradient={t.successGradient} icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><polygon points="5 3 19 12 5 21 5 3" /></svg>} />
            <StatOrb label="Published" value={counts.published} total={orbTotal} color={t.info} gradient={`linear-gradient(135deg, ${t.info}, ${t.accent2})`} icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>} />
            <StatOrb label="Completed" value={counts.completed} total={orbTotal} color={t.textSecondary} gradient={`linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})`} icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M20 6 9 17l-5-5" /></svg>} />
          </div>

          <div className="ex-dash__section-header">
            <div>
              <div className="ex-dash__section-title-row">
                <h3 className="ex-dash__section-title">Your Exams</h3>
                <ExaminerProjectFilter
                  projectFilter={projectFilter}
                  projectOptions={projectOptions}
                  onSelectProject={(value) => {
                    setProjectFilter(value);
                    setStatusFilter("active");
                    setSearch("");
                  }}
                />
                <span className="ex-dash__count-pill">
                  {filteredExams.length}
                  {filteredExams.length !== counts.total ? ` of ${counts.total}` : ""}
                </span>
              </div>
              <p className="ex-dash__section-sub">Create, monitor, and manage your assessments.</p>
            </div>
          </div>

          <div className="ex-dash__filter-bar">
            <div className="ex-dash__search-wrap">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="ex-dash__search-icon">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search exams by name, status or date..."
                className="ex-dash__search-input"
              />
            </div>
            <div className="ex-dash__chips">
              {statusChips.map((chip) => {
                const isActive = statusFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setStatusFilter(chip.key)}
                    className={`ex-dash__chip ex-dash__chip--${chip.tone} ${isActive ? "ex-dash__chip--active" : ""}`}
                  >
                    {chip.label}
                    <span className="ex-dash__chip-count">{chip.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {loadingExams ? (
            <div className="ex-dash__loading">
              <span className="ex-dash__spinner" />
              Loading exams...
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="ex-dash__empty">
              <div className="ex-dash__empty-icon">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </div>
              <div className="ex-dash__empty-title">
                {getEmptyTitle({ search, statusFilter, total: counts.total })}
              </div>
              <div>
                {search
                  ? "Try a different search term."
                  : statusFilter !== "active" && statusFilter !== "all" && counts.total > 0
                    ? "Switch to another filter to see your other exams."
                    : "Create your first exam to get started."}
              </div>
              {!search && counts.total === 0 ? (
                <div className="ex-dash__empty-action">
                  <GradientButton onClick={actions.onCreate} className="ex-dash__empty-cta-primary">
                    Create your first exam
                  </GradientButton>
                </div>
              ) : null}
              {!search && counts.total > 0 && statusFilter !== "active" ? (
                <div className="ex-dash__empty-action">
                  <GhostButton onClick={() => setStatusFilter("active")} className="ex-dash__empty-cta-ghost">
                    Back to active exams
                  </GhostButton>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="ex-dash__exam-grid">
              {filteredExams.map((exam, index) => (
                <ExamCard
                  key={exam.examid}
                  exam={exam}
                  index={index}
                  theme={theme}
                  onMonitor={actions.onMonitor}
                  onReport={actions.onReport}
                  pendingRequestCount={pendingRequestCountsByExam[String(exam.examid)] || 0}
                  onOpenRequests={actions.onOpenRequests}
                  onAssign={actions.onAssign}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
