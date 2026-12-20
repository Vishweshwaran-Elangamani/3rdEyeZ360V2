import React from "react";

export function ScheduleConflictModal({ conflict, onClose }) {
  if (!conflict) return null;

  return (
    <div role="dialog" aria-modal="true" onClick={onClose} className="iv-create__conflict-backdrop">
      <div onClick={(event) => event.stopPropagation()} className="iv-create__conflict-card">
        <div className="iv-create__conflict-head">
          <div className="iv-create__conflict-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div>
            <div className="iv-create__conflict-title">Time Frame Already Reserved</div>
            <div className="iv-create__conflict-sub">
              This time frame overlaps with your schedule or the selected candidate&apos;s schedule.
            </div>
          </div>
        </div>

        <div className="iv-create__conflict-msg">{conflict.message}</div>

        <div className="iv-create__conflict-actions">
          <button type="button" onClick={onClose} className="iv-create__conflict-btn">
            Choose Another Time
          </button>
        </div>
      </div>
    </div>
  );
}
