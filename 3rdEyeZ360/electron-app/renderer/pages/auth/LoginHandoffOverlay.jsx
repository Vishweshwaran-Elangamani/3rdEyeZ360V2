import React from "react";

export function LoginHandoffOverlay() {
  return (
    <div role="status" aria-live="polite" className="login-handoff">
      <div className="login-handoff__panel">
        <div className="login-handoff__mark">
          <svg
            width="31"
            height="31"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="3" width="7" height="7" rx="2" />
            <rect x="14" y="3" width="7" height="7" rx="2" />
            <rect x="3" y="14" width="7" height="7" rx="2" />
            <rect x="14" y="14" width="7" height="7" rx="2" />
          </svg>
        </div>
        <div className="login-handoff__title" />
        <div className="login-handoff__copy">Credentials verified successfully</div>
        <div className="login-handoff__track">
          <div className="login-handoff__fill" />
        </div>
      </div>
    </div>
  );
}
