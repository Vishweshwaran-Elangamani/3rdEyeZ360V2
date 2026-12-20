import React, { useEffect, useMemo, useRef, useState } from "react";
import useAuthStore from "../../store/authStore";
import useSocket from "../../hooks/useSocket";
import InterviewCandidateRoom from "../../components/interview/room/InterviewCandidateRoom";
import { useTheme } from "../../utils/theme";
import {
  IconMorphButton,
  InterviewCard,
  LogoutButton,
  SearchAndFilter,
  ThemeToggle,
  getAssignmentMeta,
} from "./ui";
import TempProfileSetupModal from "./setup/TempProfileSetupModal";
import { useTempDashboardData } from "./dashboard/useTempDashboardData";
import { TempHeroSection } from "./dashboard/TempHeroSection";
import { useTempProfileSetup } from "./setup/useTempProfileSetup";
import "../../styles/temporary-candidate/TemporaryCandidateDashboard.css";

export default function TemporaryCandidateDashboard({ onLogout } = {}) {
  const { user, accessToken } = useAuthStore();
  const socket = useSocket(accessToken);
  const { theme, toggleTheme, t } = useTheme();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const resumeInputRef = useRef(null);

  const [activeInterview, setActiveInterview] = useState(null);
  const [clock, setClock] = useState(() => new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { rows, loading, refreshing, firstLoadResolved, loadError, load } = useTempDashboardData({
    accessToken,
    socket,
  });

  const setup = useTempProfileSetup({
    videoRef,
    canvasRef,
    onReloadAssignments: load,
  });

  const candidateName = user?.name || rows[0]?.candidate?.name || "";

  const counts = useMemo(() => {
    const out = { all: rows.length, "action-required": 0, ready: 0, live: 0, completed: 0 };
    for (const item of rows) {
      const meta = getAssignmentMeta(item, t);
      if (Object.prototype.hasOwnProperty.call(out, meta.bucket)) {
        out[meta.bucket] += 1;
      }
    }
    return out;
  }, [rows, t]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((item) => {
      const meta = getAssignmentMeta(item, t);
      if (filter !== "all" && meta.bucket !== filter) return false;
      if (!q) return true;
      const haystack = [
        item.interview?.name,
        item.interview?.description,
        item.assignment_id,
        item.selected_session_id,
        item.interview_status,
        item.profile_setup_status,
        item.project_name,
        meta.label,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase())
        .join(" ");
      return haystack.includes(q);
    });
  }, [rows, searchQuery, filter, t]);

  if (activeInterview) {
    return (
      <InterviewCandidateRoom
        assignment={activeInterview}
        onExit={() => {
          setActiveInterview(null);
          void load(true);
        }}
      />
    );
  }

  if (loading && !firstLoadResolved) {
    return (
      <div data-theme={theme} className="tc-dash__splash">
        <div className="tc-dash__splash-body">
          <div className="tc-dash__splash-ring">
            <span className="tc-dash__splash-spinner" aria-hidden="true" />
          </div>
          <div className="tc-dash__splash-text">Preparing your interview workspace</div>
        </div>
      </div>
    );
  }

  const pageError = loadError || setup.photoError;

  return (
    <div data-theme={theme} className="tc-dash">
      <div className="tc-dash__blob tc-dash__blob--primary" aria-hidden="true" />
      <div className="tc-dash__blob tc-dash__blob--secondary" aria-hidden="true" />

      <header className="tc-dash__header">
        <div className="tc-dash__brand-group">
          <div className="tc-dash__brand-text">
            <span className="tc-dash__brand-label">Interview Workspace</span>
          </div>
        </div>

        <div className="tc-dash__header-actions">
          {candidateName ? (
            <div className="tc-dash__user-pill">
              <div className="avatar-gradient tc-dash__avatar">
                {String(candidateName).charAt(0).toUpperCase()}
              </div>
              <span className="tc-dash__user-name">{candidateName}</span>
            </div>
          ) : null}

          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <IconMorphButton refreshing={refreshing} loading={loading} onClick={() => void load(false)} />
          <LogoutButton onLogout={onLogout} />
        </div>
      </header>

      <div className="tc-dash__scroll">
        <div className="tc-dash__container">
          <TempHeroSection candidateName={candidateName} clock={clock} counts={counts} t={t} />

          <div className="tc-dash__section-head">
            <div>
              <h3 className="tc-dash__section-title">Your Interviews</h3>
              <p className="tc-dash__section-sub">
                Live updates are pushed instantly. Press refresh only if you need to recover after a
                connection issue.
              </p>
            </div>
          </div>

          <div className="tc-dash__filter-wrap">
            <SearchAndFilter
              query={searchQuery}
              onQuery={setSearchQuery}
              filter={filter}
              onFilter={setFilter}
              counts={counts}
            />
          </div>

          {pageError && !setup.active ? (
            <div className="tc-dash__error" role="alert">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="tc-dash__error-icon">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{pageError}</span>
            </div>
          ) : null}

          {filteredRows.length === 0 ? (
            <div className="tc-dash__empty">
              <div className="tc-dash__empty-icon">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <div className="tc-dash__empty-title">
                {searchQuery || filter !== "all"
                  ? "No matching interviews"
                  : "No interview assignments yet"}
              </div>
              <div>
                {searchQuery || filter !== "all"
                  ? "Try adjusting your search or filter."
                  : "Assigned interviews will appear here once scheduled by your interviewer."}
              </div>
              {searchQuery || filter !== "all" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setFilter("all");
                  }}
                  className="tc-dash__clear-btn"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="tc-dash__card-grid">
              {filteredRows.map((assignment, idx) => (
                <InterviewCard
                  key={assignment.assignment_id}
                  assignment={assignment}
                  index={idx}
                  candidateFallbackName={candidateName}
                  onOpenSetup={setup.openSetup}
                  onEnterInterview={setActiveInterview}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <TempProfileSetupModal
        theme={theme}
        active={setup.active}
        accessToken={accessToken}
        closeSetup={setup.closeSetup}
        capturedImage={setup.capturedImage}
        setCapturedImage={setup.setCapturedImage}
        cameraOpen={setup.cameraOpen}
        setCameraOpen={setup.setCameraOpen}
        cameraReady={setup.cameraReady}
        canAccept={setup.canAccept}
        videoRef={videoRef}
        canvasRef={canvasRef}
        liveValidation={setup.liveValidation}
        photoStatus={setup.photoStatus}
        setPhotoStatus={setup.setPhotoStatus}
        photoError={setup.photoError}
        setPhotoError={setup.setPhotoError}
        startCamera={setup.startCamera}
        stopCamera={setup.stopCamera}
        captureAndValidate={setup.captureAndValidate}
        saving={setup.saving}
        resumeFile={setup.resumeFile}
        setResumeFile={setup.setResumeFile}
        resumeError={setup.resumeError}
        setResumeError={setup.setResumeError}
        resumeInputRef={resumeInputRef}
        handleResumeChange={setup.handleResumeChange}
        dateOfBirth={setup.dateOfBirth}
        setDateOfBirth={setup.setDateOfBirth}
        dobError={setup.dobError}
        setDobError={setup.setDobError}
        todayIso={setup.todayIso}
        session={setup.session}
        setSession={setup.setSession}
        setupLocation={setup.setupLocation}
        setSetupLocation={setup.setSetupLocation}
        bypassLocation={setup.bypassLocation}
        setBypassLocation={setup.setBypassLocation}
        completeSetup={setup.completeSetup}
      />
    </div>
  );
}
