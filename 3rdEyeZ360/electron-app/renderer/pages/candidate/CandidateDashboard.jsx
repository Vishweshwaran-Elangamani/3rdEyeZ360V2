import React, { useEffect, useMemo, useState } from "react";
import useAuthStore from "../../store/authStore";
import useSocket from "../../hooks/useSocket";
import { useTheme } from "../../utils/theme";
import {
  ALL_PROJECTS_ID,
  getCardState,
  getStatusMeta,
  isPendingRequestStatus,
  normalizeProject,
} from "./utils/candidateUtils";
import {
  IconMorphButton,
  LogoutButton,
  RequestModal,
  ThemeToggle,
} from "./ui";
import { useCandidateDashboard } from "./dashboard/useCandidateDashboard";
import { CandidateHeroSection } from "./dashboard/CandidateHeroSection";
import { CandidateAssessmentsSection } from "./dashboard/CandidateAssessmentsSection";
import {
  EvidenceProofModal,
  SharedReportModal,
  SharedReportsSection,
} from "./dashboard/SharedReportsSection";
import "../../styles/candidate/CandidateDashboard.css";

export default function CandidateDashboard({ onEnterExam, onLogout }) {
  const { user, accessToken } = useAuthStore();
  const socket = useSocket(accessToken);
  const { theme, toggleTheme, t } = useTheme();

  const [clock, setClock] = useState(() => new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [dashboardSection, setDashboardSection] = useState("ASSESSMENTS");
  const [projectFilter, setProjectFilter] = useState(ALL_PROJECTS_ID);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const state = useCandidateDashboard({ user, accessToken, socket });
  const { assessments, pendingRequestsByAssessment, projects } = state;

  const availableProjects = useMemo(() => {
    const byId = new Map();
    for (const project of projects) {
      const normalized = normalizeProject(project);
      if (normalized) byId.set(normalized.project_id, normalized);
    }
    for (const assessment of assessments) {
      const id = String(assessment.project_id || assessment.projectid || "").trim();
      if (!id || id.toUpperCase() === ALL_PROJECTS_ID) continue;
      const name = String(assessment.project_name || assessment.projectname || id).trim();
      if (!byId.has(id)) {
        byId.set(id, { project_id: id, projectid: id, project_name: name, projectname: name });
      }
    }
    return Array.from(byId.values()).sort((a, b) =>
      String(a.project_name).localeCompare(String(b.project_name)),
    );
  }, [projects, assessments]);

  const allottedCount = assessments.length;
  const completedCount = assessments.filter((assessment) => {
    const pending = pendingRequestsByAssessment[assessment.assessmentid] ?? null;
    return getCardState(assessment, pending).mode === "completed";
  }).length;
  const activeCount = assessments.filter((assessment) => {
    const pending = pendingRequestsByAssessment[assessment.assessmentid];
    return getCardState(assessment, pending).mode === "enter";
  }).length;
  const pendingCount = assessments.filter((assessment) => {
    const pending = pendingRequestsByAssessment[assessment.assessmentid];
    return Boolean(pending) || isPendingRequestStatus(assessment.status);
  }).length;

  const projectAssessments = useMemo(
    () =>
      assessments.filter((assessment) => {
        const assessmentProjectId = String(
          assessment.project_id || assessment.projectid || "",
        ).trim();
        const isCommon =
          !assessmentProjectId ||
          assessmentProjectId.toUpperCase() === ALL_PROJECTS_ID ||
          Boolean(assessment.is_global || assessment.isglobal);
        if (projectFilter === ALL_PROJECTS_ID) return isCommon;
        return !isCommon && assessmentProjectId === String(projectFilter);
      }),
    [assessments, projectFilter],
  );

  const bucketCounts = useMemo(() => {
    const counts = {
      all: projectAssessments.length,
      ready: 0,
      approved: 0,
      "awaiting-review": 0,
      "reentry-required": 0,
      terminated: 0,
    };
    for (const assessment of projectAssessments) {
      const pending = pendingRequestsByAssessment[assessment.assessmentid] ?? null;
      const meta = getStatusMeta(assessment.status, assessment.examstatus, pending, t, assessment);
      if (Object.prototype.hasOwnProperty.call(counts, meta.bucket)) {
        counts[meta.bucket] += 1;
      }
    }
    return counts;
  }, [projectAssessments, pendingRequestsByAssessment, t]);

  const filteredAssessments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return projectAssessments.filter((assessment) => {
      const pending = pendingRequestsByAssessment[assessment.assessmentid] ?? null;
      const meta = getStatusMeta(assessment.status, assessment.examstatus, pending, t, assessment);
      if (filter !== "all" && meta.bucket !== filter) return false;
      if (!query) return true;
      return [
        assessment.name,
        assessment.description,
        assessment.assessmentid,
        assessment.examid,
        assessment.date,
        assessment.starttime,
        assessment.endtime,
        assessment.status,
        assessment.examstatus,
        assessment.project_name,
        assessment.projectname,
        meta.label,
      ]
        .filter(Boolean)
        .map((value) => String(value).toLowerCase())
        .join(" ")
        .includes(query);
    });
  }, [projectAssessments, searchQuery, filter, pendingRequestsByAssessment, t]);

  if (state.loading && !state.hasResolvedInitialLoad) {
    return (
      <div data-theme={theme} className="cd-dash__splash">
        <div className="cd-dash__splash-inner">
          <div className="cd-dash__splash-ring">
            <span className="cd-dash__splash-spinner" />
          </div>
          <div className="cd-dash__splash-label">Preparing your workspace</div>
        </div>
      </div>
    );
  }

  const sectionTabs = [
    {
      key: "ASSESSMENTS",
      label: "Your Assessments",
      count: allottedCount,
      description: "View and manage assessment access",
    },
    {
      key: "REPORTS",
      label: "Shared Assessment Reports",
      count: state.sharedReports.length,
      description: "Open reports shared by your examiner",
    },
  ];

  return (
    <div data-theme={theme} className="cd-dash">
      <div className="cd-dash__blob cd-dash__blob--primary" aria-hidden="true" />
      <div className="cd-dash__blob cd-dash__blob--secondary" aria-hidden="true" />

      <header className="cd-dash__header">
        <div className="cd-dash__brand-group">
          <div className="cd-dash__brand-text">
            <span className="cd-dash__brand-title" />
            <span className="cd-dash__brand-subtitle">Candidate Workspace</span>
          </div>
        </div>

        <div className="cd-dash__header-actions">
          {user?.name ? (
            <div className="cd-dash__user-pill">
              <div className="avatar-gradient cd-dash__avatar">
                {String(user.name).charAt(0).toUpperCase()}
              </div>
              <span className="cd-dash__user-name">{user.name}</span>
            </div>
          ) : null}

          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <IconMorphButton
            refreshing={state.refreshing}
            loading={state.loading}
            onClick={() => {
              void state.fetchAssessments(false);
              void state.fetchSharedReports(false);
            }}
          />
          <LogoutButton onLogout={onLogout} />
        </div>
      </header>

      <div className="cd-dash__scroll">
        <div className="cd-dash__container">
          <CandidateHeroSection
            user={user}
            clock={clock}
            t={t}
            allottedCount={allottedCount}
            activeCount={activeCount}
            pendingCount={pendingCount}
            completedCount={completedCount}
          />

          <div className="cd-dash__section-tabs">
            {sectionTabs.map((section) => {
              const isActive = dashboardSection === section.key;
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => setDashboardSection(section.key)}
                  aria-pressed={isActive}
                  className={`cd-dash__section-tab ${isActive ? "cd-dash__section-tab--active" : ""}`}
                >
                  <span className="cd-dash__section-tab-inner">
                    <span className="cd-dash__section-tab-top">
                      <span className="cd-dash__section-tab-label">{section.label}</span>
                      <span className="cd-dash__section-tab-count">{section.count}</span>
                    </span>
                    <span className="cd-dash__section-tab-desc">{section.description}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <SharedReportsSection
            isVisible={dashboardSection === "REPORTS"}
            loading={state.sharedReportsLoading}
            reports={state.sharedReports}
            onOpenReport={state.openSharedReport}
          />

          <CandidateAssessmentsSection
            isVisible={dashboardSection === "ASSESSMENTS"}
            theme={theme}
            projectFilter={projectFilter}
            availableProjects={availableProjects}
            searchQuery={searchQuery}
            filter={filter}
            bucketCounts={bucketCounts}
            filteredAssessments={filteredAssessments}
            pendingRequestsByAssessment={pendingRequestsByAssessment}
            error={state.error}
            onSelectProject={(projectId) => {
              setProjectFilter(projectId);
              setFilter("all");
              setSearchQuery("");
            }}
            onSearchChange={setSearchQuery}
            onFilterChange={setFilter}
            onClearFilters={() => {
              setSearchQuery("");
              setFilter("all");
            }}
            onEnterExam={onEnterExam}
            onOpenRequestModal={state.openRequestModal}
          />
        </div>
      </div>

      <SharedReportModal
        report={state.selectedSharedReport}
        evidenceLoadingId={state.evidenceLoadingId}
        onClose={() => state.setSelectedSharedReport(null)}
        onOpenEvidence={state.openSharedEvidence}
      />

      <EvidenceProofModal
        evidence={state.selectedEvidence}
        onClose={() => state.setSelectedEvidence(null)}
      />

      <RequestModal
        open={state.requestModalOpen}
        exam={state.selectedExamForRequest}
        reason={state.requestReason}
        onChangeReason={state.setRequestReason}
        onClose={state.closeRequestModal}
        onSubmit={state.submitPermissionRequest}
        submitting={state.submittingRequest}
        submitError={state.submitRequestError}
      />
    </div>
  );
}
