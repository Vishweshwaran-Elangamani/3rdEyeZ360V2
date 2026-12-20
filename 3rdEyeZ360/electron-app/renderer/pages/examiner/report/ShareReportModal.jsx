import React from "react";
import { GhostButton, GradientButton } from "../ui/ExaminerButtons";

export function ShareReportModal({
  candidate,
  examName,
  theme,
  working,
  onCancel,
  onConfirm,
}) {
  if (!candidate) return null;

  return (
    <div className="ex-report__modal-overlay">
      <div className="ex-report__modal-card">
        <h3 className="ex-report__modal-title">Share Individual Assessment Report</h3>
        <p className="ex-report__modal-desc">
          Share the secured in-app report for <strong>{candidate.candidatename}</strong>. The
          candidate will see start and end time, duration, final status, credibility score,
          confirmed violations, and violation timings. Examiner-only evidence and internal metadata
          are excluded.
        </p>
        <div className="ex-report__modal-summary">
          {candidate.candidateemail || "Candidate email unavailable"}
          <br />
          Assessment: {examName}
        </div>
        <div className="ex-report__modal-actions">
          <GhostButton theme={theme} disabled={working} onClick={onCancel}>
            Cancel
          </GhostButton>
          <GradientButton theme={theme} disabled={working} onClick={onConfirm}>
            {working ? "Sharing..." : "Share Report"}
          </GradientButton>
        </div>
      </div>
    </div>
  );
}
