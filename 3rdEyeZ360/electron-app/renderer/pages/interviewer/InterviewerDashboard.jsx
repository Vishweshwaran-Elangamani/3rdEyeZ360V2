import React, { useEffect, useMemo, useState } from "react";
import useAuthStore from "../../store/authStore";
import useSocket from "../../hooks/useSocket";
import CreateInterview from "./create/CreateInterview";
import InterviewCandidates from "./candidates/InterviewCandidates";
import InterviewReportView from "../../components/interview/report/InterviewReportView";
import { THEMES, useTheme } from "../../utils/theme";
import {
  GradientButton,
  IconMorphButton,
  LogoutButton,
  ThemeToggle,
  interviewStatusMeta,
} from "./ui";
import InterviewerTodaySchedule from "./schedule/InterviewerTodaySchedule";
import { useInterviewerDashboard } from "./dashboard/useInterviewerDashboard";
import { InterviewerHeroSection } from "./dashboard/InterviewerHeroSection";
import { InterviewerListSection } from "./dashboard/InterviewerListSection";
import "../../styles/interviewer/InterviewerDashboard.css";

export default function InterviewerDashboard() {
  const { theme, toggleTheme } = useTheme();
  const t = THEMES[theme] || THEMES.dark;
  const { accessToken, user } = useAuthStore();
  const socket = useSocket(accessToken);

  const [tab, setTab] = useState("interviews");
  const [selected, setSelected] = useState(null);
  const [reportInterview, setReportInterview] = useState(null);
  const [scheduleView, setScheduleView] = useState("list");
  const [clock, setClock] = useState(() => new Date());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("ALL");

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { items, today, loading, refreshing, error, loadInterviews, loadToday } =
    useInterviewerDashboard({ accessToken, socket, tab });

  const availableProjects = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      const pid = String(item.project_id || "").trim();
      if (!pid || pid.toUpperCase() === "ALL" || item.is_global) continue;
      if (!map.has(pid)) {
        map.set(pid, { project_id: pid, project_name: item.project_name || pid });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      String(a.project_name).localeCompare(String(b.project_name)),
    );
  }, [items]);

  const projectItems = useMemo(() => {
    if (projectFilter === "ALL") return items;
    return items.filter((item) => String(item.project_id || "").trim() === String(projectFilter));
  }, [items, projectFilter]);

  const completedCount = items.reduce(
    (sum, item) => sum + (Number(item.setup_completed_count) || 0),
    0,
  );
  const assignedCount = items.reduce((sum, item) => sum + (Number(item.candidate_count) || 0), 0);

  const counts = useMemo(() => {
    let ready = 0;
    let pending = 0;
    let nativeCount = 0;
    for (const item of projectItems) {
      const meta = interviewStatusMeta(item, t);
      if (meta.key === "ready" || meta.key === "running") ready += 1;
      else if (meta.key === "pending") pending += 1;
      if (String(item.interview_mode || "").toUpperCase() === "NATIVE_LIVE") {
        nativeCount += 1;
      }
    }
    return { all: projectItems.length, ready, pending, native: nativeCount };
  }, [projectItems, t]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projectItems.filter((item) => {
      const meta = interviewStatusMeta(item, t);
      if (statusFilter === "ready" && meta.key !== "ready" && meta.key !== "running") return false;
      if (statusFilter === "pending" && meta.key !== "pending") return false;
      if (
        statusFilter === "native" &&
        String(item.interview_mode || "").toUpperCase() !== "NATIVE_LIVE"
      ) {
        return false;
      }
      if (!query) return true;
      return [
        item.name,
        item.interview_id,
        item.project_name,
        item.session_type,
        item.interview_mode,
        meta.label,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
        .join(" ")
        .includes(query);
    });
  }, [projectItems, search, statusFilter, t]);

  if (tab === "create") {
    return (
      <CreateInterview
        onBack={() => setTab("interviews")}
        onCreated={() => {
          setTab("interviews");
          void loadInterviews();
          void loadToday();
        }}
      />
    );
  }

  if (reportInterview) {
    return (
      <InterviewReportView
        interview={reportInterview}
        onBack={() => {
          setReportInterview(null);
          void loadInterviews(true);
        }}
      />
    );
  }

  if (selected && tab === "interviews") {
    return (
      <InterviewCandidates
        interview={selected}
        onBack={() => {
          setSelected(null);
          void loadInterviews(true);
          void loadToday();
        }}
      />
    );
  }

  const sectionTabs = [
    {
      key: "interviews",
      label: "Your Interviews",
      count: items.length,
      description: "Select an interview to view and monitor assigned candidates",
    },
    {
      key: "today",
      label: "Today's Schedule",
      count: today.length,
      description: "View candidates scheduled for interview sessions today",
    },
  ];

  return (
    <div data-theme={theme} className="iv-dash">
      <div className="iv-dash__blob iv-dash__blob--primary" aria-hidden="true" />
      <div className="iv-dash__blob iv-dash__blob--secondary" aria-hidden="true" />

      <header className="iv-dash__header">
        <div className="iv-dash__brand-group">
          <div className="iv-dash__brand-text">
            <span className="iv-dash__brand-title">3rdEyeZ360</span>
            <span className="iv-dash__brand-subtitle">Interviewer Workspace</span>
          </div>
        </div>

        <div className="iv-dash__header-actions">
          {user?.name || user?.email ? (
            <div className="iv-dash__user-pill">
              <div className="avatar-gradient iv-dash__avatar">
                {String(user?.name || user?.email || "I").charAt(0).toUpperCase()}
              </div>
              <span className="iv-dash__user-name">{user?.name || user?.email}</span>
            </div>
          ) : null}
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <IconMorphButton
            refreshing={refreshing}
            loading={loading}
            onClick={() => {
              void loadInterviews(false);
              void loadToday();
            }}
          />
          <LogoutButton />
          <GradientButton onClick={() => setTab("create")} className="iv-dash__create-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create Interview
          </GradientButton>
        </div>
      </header>

      <div className="iv-dash__scroll">
        <div className="iv-dash__container">
          <InterviewerHeroSection
            user={user}
            clock={clock}
            t={t}
            totalInterviews={items.length}
            assignedCount={assignedCount}
            completedCount={completedCount}
            todayCount={today.length}
          />

          {error ? (
            <div className="iv-dash__error" role="alert">
              {error}
            </div>
          ) : null}

          <div className="iv-dash__section-tabs">
            {sectionTabs.map((section) => {
              const isActive = tab === section.key;
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => setTab(section.key)}
                  aria-pressed={isActive}
                  className={`iv-dash__section-tab ${
                    isActive ? "iv-dash__section-tab--active" : ""
                  }`}
                >
                  <span className="iv-dash__section-tab-inner">
                    <span className="iv-dash__section-tab-top">
                      <span className="iv-dash__section-tab-label">{section.label}</span>
                      <span className="iv-dash__section-tab-count">{section.count}</span>
                    </span>
                    <span className="iv-dash__section-tab-desc">{section.description}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {tab === "interviews" ? (
            <InterviewerListSection
              items={items}
              filteredItems={filteredItems}
              loading={loading}
              counts={counts}
              search={search}
              onSearchChange={setSearch}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              projectFilter={projectFilter}
              onProjectFilterChange={setProjectFilter}
              availableProjects={availableProjects}
              onOpenInterview={setSelected}
              onOpenReport={setReportInterview}
              onCreateInterview={() => setTab("create")}
            />
          ) : (
            <InterviewerTodaySchedule
              today={today}
              scheduleView={scheduleView}
              setScheduleView={setScheduleView}
              loadToday={loadToday}
            />
          )}
        </div>
      </div>
    </div>
  );
}
