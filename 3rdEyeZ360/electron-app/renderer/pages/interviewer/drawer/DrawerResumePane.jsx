import React from "react";

export function DrawerResumePane({
  opened,
  resumeData,
  resumeLoading,
  resumeError,
  resumeBlobUrl,
  formatResumeSize,
}) {
  const isPdf = Boolean(
    resumeData &&
      (String(resumeData.content_type || "").toLowerCase().includes("pdf") ||
        String(resumeData.filename || "").toLowerCase().endsWith(".pdf")),
  );

  return (
    <div className="iv-drawer__resume-pane">
      <div className="iv-drawer__resume-bar">
        <span
          className="iv-drawer__resume-name"
          title={resumeData?.filename || opened.resume_filename || "Resume"}
        >
          {resumeData?.filename || opened.resume_filename || "Candidate Resume"}
        </span>
        {resumeData?.size_bytes ? (
          <span className="iv-drawer__resume-size">{formatResumeSize(resumeData.size_bytes)}</span>
        ) : null}
      </div>

      <div
        className={`iv-drawer__resume-stage ${isPdf ? "iv-drawer__resume-stage--pdf" : ""}`}
      >
        {resumeLoading ? (
          <div className="iv-drawer__resume-loading">Loading candidate resume...</div>
        ) : resumeError ? (
          <div className="iv-drawer__resume-error">{resumeError}</div>
        ) : resumeBlobUrl && isPdf ? (
          <iframe
            title="Candidate Resume PDF"
            src={`${resumeBlobUrl}#navpanes=0&toolbar=1&view=FitH`}
            className="iv-drawer__resume-iframe"
          />
        ) : resumeData ? (
          <div className="iv-drawer__resume-fallback">
            <div className="iv-drawer__resume-fallback-title">{resumeData.filename}</div>
            <p className="iv-drawer__resume-fallback-copy">
              Inline preview is available for PDF files. Click Download above to open this file.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
