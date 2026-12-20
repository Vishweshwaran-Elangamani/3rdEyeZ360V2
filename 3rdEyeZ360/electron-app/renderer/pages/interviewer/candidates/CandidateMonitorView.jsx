import React from "react";
import InterviewLiveMonitor from "../../../components/interview/monitor/InterviewLiveMonitor";
import {
  GhostButton,
  GradientButton,
  LogoutButton,
  StatusPill,
  ThemeToggle,
} from "../ui";
import InterviewDetailsDrawer from "../drawer/InterviewDetailsDrawer";
import { formatDob, formatResumeSize } from "./interviewCandidateUtils";

export function CandidateMonitorView({
  theme,
  toggleTheme,
  interview,
  opened,
  projectLabel,
  monitor,
  session,
  panel,
  error,
  onBackToList,
  onRefresh,
}) {
  const c = opened.candidate || {};
  const name = c.name || c.full_name || "Candidate";
  const state = String(opened.interview_status || "SCHEDULED").toUpperCase();
  const canStart = !["STARTED", "PAUSED", "COMPLETED"].includes(state);

  const isSplitPanel = panel.rightPanelTab === "resume" || panel.rightPanelTab === "alerts";
  const violationsCount = monitor.violations?.length || 0;
  const totalAlertsCount = violationsCount + (monitor.warnings?.length || 0);
  const isAlertsActive = panel.showDetails && panel.rightPanelTab === "alerts";
  const isDetailsActive = panel.showDetails && panel.rightPanelTab === "details";

  return (
    <div data-theme={theme} className="iv-cnd">
      <header className="iv-cnd__monitor-header">
        <GhostButton onClick={onBackToList} className="iv-cnd__back-btn">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Back
        </GhostButton>

        <div className="iv-cnd__title-group">
          <span className="iv-cnd__monitor-title">{interview.name}</span>
          <span className="iv-cnd__subtitle">
            {name} • {opened.assignment_id} • Live monitor
          </span>
        </div>

        <StatusPill status={state} />

        {session.notice ? <span className="iv-cnd__notice">{session.notice}</span> : null}

        <div className="iv-cnd__monitor-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />

          {canStart ? (
            <GradientButton
              tone="success"
              onClick={session.start}
              disabled={session.starting || session.controlBusy}
            >
              {session.starting ? "Starting..." : "Start Interview"}
            </GradientButton>
          ) : state === "STARTED" ? (
            <GradientButton tone="success" disabled>
              Running
            </GradientButton>
          ) : null}

          <GhostButton
            disabled={session.controlBusy || state !== "STARTED"}
            onClick={() => session.control("pause")}
          >
            Pause
          </GhostButton>

          <GradientButton
            tone="success"
            disabled={session.controlBusy || state !== "PAUSED"}
            onClick={() => session.control("resume")}
          >
            Resume
          </GradientButton>

          <GradientButton
            tone="danger"
            disabled={session.controlBusy || state === "COMPLETED"}
            onClick={() => session.control("terminate")}
          >
            Terminate
          </GradientButton>

          <GhostButton
            onClick={() => {
              if (isAlertsActive) {
                panel.closeRightPanel();
              } else {
                panel.openAlertsPanel(panel.alertsSubTab);
              }
            }}
            className={isAlertsActive ? "iv-cnd__alerts-btn--active" : ""}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Violation &amp; Warning
            {totalAlertsCount > 0 ? (
              <span
                className={`iv-cnd__alerts-badge ${
                  violationsCount > 0
                    ? "iv-cnd__alerts-badge--danger"
                    : "iv-cnd__alerts-badge--warning"
                }`}
              >
                {totalAlertsCount}
              </span>
            ) : null}
          </GhostButton>

          <GhostButton
            onClick={() => {
              if (isDetailsActive) {
                panel.closeRightPanel();
              } else {
                panel.setRightPanelTab("details");
                panel.setShowDetails(true);
              }
            }}
            className={isDetailsActive ? "iv-cnd__details-btn--active" : ""}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <line x1="15" y1="3" x2="15" y2="21" />
            </svg>
            {isDetailsActive ? "Hide Details" : "Candidate Details"}
            {!isDetailsActive && Number(session.admission?.reasons_pending || 0) > 0 ? (
              <span className="iv-cnd__pending-badge">{session.admission.reasons_pending}</span>
            ) : null}
          </GhostButton>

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

      {error ? (
        <div className="iv-cnd__monitor-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="iv-cnd__split-body">
        <div className="iv-cnd__workspace">
          {session.admission?.admission_status === "REJOIN_PENDING" ? (
            <div className="iv-cnd__rejoin-banner">
              <div className="iv-cnd__rejoin-copy">
                <div className="iv-cnd__rejoin-title">
                  Candidate requests to rejoin (Request #
                  {session.admission.pending_request?.request_number ||
                    session.admission.request_count}
                  )
                </div>
                <div className="iv-cnd__rejoin-desc">
                  Allow the candidate to rejoin first, then ask for the explanation during the live
                  interview and record it in the right panel.
                </div>
              </div>
              <div className="iv-cnd__btn-row">
                <GradientButton
                  tone="success"
                  disabled={session.controlBusy}
                  onClick={() => session.decideAdmission("APPROVE")}
                >
                  Allow Entry
                </GradientButton>
                <GradientButton
                  tone="danger"
                  disabled={session.controlBusy}
                  onClick={() => session.decideAdmission("REJECT")}
                >
                  Reject
                </GradientButton>
              </div>
            </div>
          ) : null}

          <InterviewLiveMonitor
            assignmentId={opened.assignment_id}
            theme={theme}
            compactMode={panel.showDetails && isSplitPanel}
            monitor={monitor}
            hideInlineAlerts
            onOpenAlerts={panel.openAlertsPanel}
          />
        </div>

        {panel.showDetails ? (
          <InterviewDetailsDrawer
            theme={theme}
            opened={opened}
            c={c}
            name={name}
            state={state}
            projectLabel={projectLabel}
            isSplitPanel={isSplitPanel}
            panelWide={panel.panelWide}
            setPanelWide={panel.setPanelWide}
            rightPanelTab={panel.rightPanelTab}
            setRightPanelTab={panel.setRightPanelTab}
            alertsSubTab={panel.alertsSubTab}
            setAlertsSubTab={panel.setAlertsSubTab}
            totalAlertsCount={totalAlertsCount}
            openResumePanel={panel.openResumePanel}
            downloadResume={panel.downloadResume}
            closeRightPanel={panel.closeRightPanel}
            resumeData={panel.resumeData}
            resumeLoading={panel.resumeLoading}
            resumeError={panel.resumeError}
            resumeBlobUrl={panel.resumeBlobUrl}
            formatResumeSize={formatResumeSize}
            formatDob={formatDob}
            monitor={monitor}
            locationInfo={session.locationInfo}
            admission={session.admission}
            reasonDrafts={session.reasonDrafts}
            setReasonDrafts={session.setReasonDrafts}
            reasonBusy={session.reasonBusy}
            saveReentryReason={session.saveReentryReason}
          />
        ) : null}
      </div>
    </div>
  );
}
