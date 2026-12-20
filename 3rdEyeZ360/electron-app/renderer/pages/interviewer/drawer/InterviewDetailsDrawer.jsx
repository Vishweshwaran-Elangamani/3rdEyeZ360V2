import React from "react";
import { LocationMap } from "../../../components/interview/location/InterviewLocation";
import { InterviewAlertsPanel } from "../../../components/interview/monitor/InterviewLiveMonitor";
import { GradientButton, StatusPill } from "../ui";
import { DrawerResumePane } from "./DrawerResumePane";
import { DrawerReentryHistory } from "./DrawerReentryHistory";
import "../../../styles/interviewer/InterviewDetailsDrawer.css";

function getLocationMeta(status) {
  if (status === "MATCH") return { label: "Same location", tone: "success" };
  if (status === "MISMATCH") return { label: "Different location", tone: "danger" };
  return { label: "Unable to verify", tone: "warning" };
}

export default function InterviewDetailsDrawer({
  theme,
  opened,
  c,
  name,
  state,
  projectLabel,
  isSplitPanel,
  panelWide,
  setPanelWide,
  rightPanelTab,
  setRightPanelTab,
  alertsSubTab,
  setAlertsSubTab,
  totalAlertsCount,
  openResumePanel,
  downloadResume,
  closeRightPanel,
  resumeData,
  resumeLoading,
  resumeError,
  resumeBlobUrl,
  formatResumeSize,
  formatDob,
  monitor,
  locationInfo,
  admission,
  reasonDrafts,
  setReasonDrafts,
  reasonBusy,
  saveReentryReason,
}) {
  const widthModifier = isSplitPanel
    ? panelWide
      ? "iv-drawer--split-wide"
      : "iv-drawer--split"
    : "iv-drawer--docked";

  const locationMeta = getLocationMeta(locationInfo?.verification?.status);
  const canToggleWide =
    (rightPanelTab === "resume" && Boolean(resumeData)) || rightPanelTab === "alerts";

  const identityFields = [
    ["Date of Birth", formatDob(opened.date_of_birth || c.date_of_birth)],
    ["Project", projectLabel],
    ["Session", opened.selected_session_id || opened.session?.session_id || "—"],
    [
      "Scheduled",
      opened.scheduled_start_at
        ? new Date(opened.scheduled_start_at).toLocaleString([], {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })
        : "—",
    ],
    ["Profile Setup", opened.profile_setup_status || "—"],
  ];

  return (
    <aside className={`iv-drawer ${widthModifier}`}>
      <div className="iv-drawer__header">
        <div className="iv-drawer__tabs">
          <button
            type="button"
            onClick={() => setRightPanelTab("details")}
            className={`iv-drawer__tab ${
              rightPanelTab === "details" ? "iv-drawer__tab--active" : ""
            }`}
          >
            Details
          </button>

          {opened.has_resume ? (
            <button
              type="button"
              onClick={() => openResumePanel(opened.assignment_id)}
              className={`iv-drawer__tab iv-drawer__tab--inline ${
                rightPanelTab === "resume" ? "iv-drawer__tab--active" : ""
              }`}
            >
              Resume
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setRightPanelTab("alerts")}
            className={`iv-drawer__tab iv-drawer__tab--inline ${
              rightPanelTab === "alerts" ? "iv-drawer__tab--danger" : ""
            }`}
          >
            <span>Violation &amp; Warning</span>
            {totalAlertsCount > 0 ? (
              <span className="iv-drawer__tab-badge">{totalAlertsCount}</span>
            ) : null}
          </button>
        </div>

        <div className="iv-drawer__header-actions">
          {canToggleWide ? (
            <button
              type="button"
              onClick={() => setPanelWide((w) => !w)}
              title={panelWide ? "Compact width" : "Expand width"}
              className="iv-drawer__wide-btn"
            >
              {panelWide ? "Compact" : "Wide"}
            </button>
          ) : null}
          {rightPanelTab === "resume" && resumeData ? (
            <button
              type="button"
              onClick={downloadResume}
              title="Download resume"
              className="iv-drawer__download-btn"
            >
              Download
            </button>
          ) : null}
          <button
            type="button"
            onClick={closeRightPanel}
            aria-label="Hide panel"
            title="Hide panel"
            className="iv-drawer__close-btn"
          >
            ×
          </button>
        </div>
      </div>

      {rightPanelTab === "resume" ? (
        <DrawerResumePane
          opened={opened}
          resumeData={resumeData}
          resumeLoading={resumeLoading}
          resumeError={resumeError}
          resumeBlobUrl={resumeBlobUrl}
          formatResumeSize={formatResumeSize}
        />
      ) : rightPanelTab === "alerts" ? (
        <InterviewAlertsPanel
          monitor={monitor}
          theme={theme}
          activeSubTab={alertsSubTab}
          onSubTabChange={setAlertsSubTab}
          isWide={panelWide}
        />
      ) : (
        <div className="iv-drawer__details-scroll">
          <div className="iv-drawer__identity">
            <div className="iv-drawer__identity-row">
              {opened.profile_picture_url ? (
                <img src={opened.profile_picture_url} alt={name} className="iv-drawer__photo" />
              ) : (
                <div className="avatar-gradient iv-drawer__avatar">
                  {name.slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="iv-drawer__identity-text">
                <div className="iv-drawer__name">{name}</div>
                <div className="iv-drawer__email">{c.email || "Email unavailable"}</div>
              </div>

              <StatusPill status={state} />
            </div>

            <div className="iv-drawer__info-grid">
              {identityFields.map(([label, val]) => (
                <div key={label} className="iv-drawer__info-cell">
                  <div className="iv-drawer__info-label">{label}</div>
                  <div className="iv-drawer__info-val" title={String(val)}>
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            className={`iv-drawer__resume-card ${
              opened.has_resume ? "iv-drawer__resume-card--uploaded" : ""
            }`}
          >
            <div className="iv-drawer__card-head">
              <span className="iv-drawer__card-title">Candidate Resume</span>
              <span
                className={`iv-drawer__pill ${
                  opened.has_resume ? "iv-drawer__pill--success" : "iv-drawer__pill--muted"
                }`}
              >
                {opened.has_resume ? "Uploaded" : "Not Uploaded"}
              </span>
            </div>

            {opened.has_resume ? (
              <>
                <div
                  className="iv-drawer__resume-meta"
                  title={opened.resume_filename || "Resume"}
                >
                  {opened.resume_filename || "Candidate Resume"}
                  {opened.resume_size_bytes
                    ? ` · ${formatResumeSize(opened.resume_size_bytes)}`
                    : ""}
                </div>
                <GradientButton
                  onClick={() => openResumePanel(opened.assignment_id)}
                  className="iv-drawer__full-btn"
                >
                  View Resume
                </GradientButton>
              </>
            ) : (
              <div className="iv-drawer__empty-note">
                The candidate did not upload a resume during setup.
              </div>
            )}
          </div>

          <div className="iv-drawer__section-card">
            <div className="iv-drawer__card-head">
              <span className="iv-drawer__card-title">Location Verification</span>
              <span className={`iv-drawer__pill iv-drawer__pill--${locationMeta.tone}`}>
                {locationMeta.label}
              </span>
            </div>
            <div className="iv-drawer__distance">
              Distance: {locationInfo?.verification?.distance_meters ?? "Unavailable"} m •
              Tolerance: 200 m
            </div>

            <div className="iv-drawer__map-label">Setup Location</div>
            <LocationMap point={locationInfo?.setup_location} theme={theme} />

            <div className="iv-drawer__map-label iv-drawer__map-label--spaced">
              Interview Entry Location
            </div>
            <LocationMap point={locationInfo?.entry_location} theme={theme} />
          </div>

          <DrawerReentryHistory
            admission={admission}
            reasonDrafts={reasonDrafts}
            setReasonDrafts={setReasonDrafts}
            reasonBusy={reasonBusy}
            saveReentryReason={saveReentryReason}
          />
        </div>
      )}
    </aside>
  );
}
