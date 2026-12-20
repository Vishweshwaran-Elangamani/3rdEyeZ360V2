import React from "react";
import { formatFileSize } from "./useTempProfileSetup";

export function TempResumeSection({
  active,
  resumeFile,
  setResumeFile,
  resumeError,
  setResumeError,
  resumeInputRef,
  handleResumeChange,
}) {
  const hasResume = Boolean(resumeFile || active.has_resume);

  return (
    <div className={`tc-modal__resume-card ${hasResume ? "tc-modal__resume-card--ready" : ""}`}>
      <div className="tc-modal__resume-head">
        <div className="tc-modal__resume-title-row">
          <span
            className={`tc-modal__resume-icon ${hasResume ? "tc-modal__resume-icon--ready" : ""}`}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </span>
          <div className="tc-modal__resume-title">
            2. Upload Resume *
            <span className="tc-modal__resume-hint">(Required · PDF only · Max 5 MB)</span>
          </div>
        </div>
      </div>

      <input
        ref={resumeInputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleResumeChange}
        className="tc-modal__hidden"
      />

      {resumeFile ? (
        <div className="tc-modal__resume-file">
          <div className="tc-modal__resume-meta">
            <div className="tc-modal__resume-name">{resumeFile.name}</div>
            <div className="tc-modal__resume-size">
              {formatFileSize(resumeFile.size)} · Ready to upload
            </div>
          </div>
          <div className="tc-modal__resume-actions">
            <button
              type="button"
              onClick={() => resumeInputRef.current?.click()}
              className="tc-modal__change-btn"
            >
              Change
            </button>
            <button
              type="button"
              onClick={() => {
                setResumeFile(null);
                setResumeError("");
                if (resumeInputRef.current) resumeInputRef.current.value = "";
              }}
              className="tc-modal__remove-btn"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div className="tc-modal__resume-empty">
          <span className="tc-modal__resume-copy">
            {active.resume_filename
              ? `Current resume: ${active.resume_filename}`
              : "Share your resume so your interviewer can review your background and projects."}
          </span>
          <button
            type="button"
            onClick={() => resumeInputRef.current?.click()}
            className="tc-modal__choose-btn"
          >
            {active.resume_filename ? "Replace Resume" : "Choose File"}
          </button>
        </div>
      )}

      {resumeError ? <div className="tc-modal__field-error">{resumeError}</div> : null}
    </div>
  );
}
