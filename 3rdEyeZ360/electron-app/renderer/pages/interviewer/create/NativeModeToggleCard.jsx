import React from "react";

export function NativeModeToggleCard({ isNative, onToggle }) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isNative}
      onClick={onToggle}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onToggle();
        }
      }}
      className={`iv-create__native-card ${isNative ? "iv-create__native-card--active" : ""}`}
    >
      <div className="iv-create__native-left">
        <div className="iv-create__native-icon">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 7l-7 5 7 5V7z" />
            <rect x="1" y="5" width="15" height="14" rx="2" />
          </svg>
        </div>
        <div className="iv-create__cand-meta">
          <div className="iv-create__native-title">Use 3rdEyeZ360 Native Live Interview</div>
          <div className="iv-create__native-desc">
            Native mode uses the built-in interview workspace. No external website is required.
          </div>
        </div>
      </div>

      <div className="iv-create__native-right">
        <span className="iv-create__native-state">{isNative ? "Enabled" : "Off"}</span>
        <span aria-hidden="true" className="iv-create__native-switch">
          <span className="iv-create__native-knob" />
        </span>
      </div>
    </div>
  );
}
