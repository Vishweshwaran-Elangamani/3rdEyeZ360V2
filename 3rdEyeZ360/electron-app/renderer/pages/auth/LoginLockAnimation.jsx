import React from "react";
import { LOCK_STATE } from "./loginUtils";

export function LoginLockAnimation({ hasEmail, hasPassword, lockState }) {
  const isError = lockState === LOCK_STATE.ERROR;
  const isSuccess = lockState === LOCK_STATE.SUCCESS;
  const keyInserted = hasEmail && hasPassword;

  const modifier = isError
    ? "login-lock--error"
    : isSuccess
      ? "login-lock--success"
      : keyInserted
        ? "login-lock--ready"
        : hasEmail
          ? "login-lock--detected"
          : "";

  const statusText = isError
    ? "Access Denied"
    : isSuccess
      ? "Access Granted"
      : keyInserted
        ? "Ready to Unlock"
        : hasEmail
          ? "Key Detected"
          : "Awaiting Credentials";

  return (
    <div className={`login-lock ${modifier}`.trim()}>
      <div className="login-lock__stage">
        <div className="login-lock__glow" aria-hidden="true" />

        {isSuccess ? (
          <>
            <div className="login-lock__ring" aria-hidden="true" />
            <div className="login-lock__ring login-lock__ring--two" aria-hidden="true" />
          </>
        ) : null}

        <div className="login-lock__graphic">
          <svg width="100" height="112" viewBox="0 0 100 112" fill="none" className="login-lock__svg">
            <rect x="18" y="48" width="64" height="54" rx="9" className="login-lock__body" />

            <g className="login-lock__shackle">
              <path d="M25 49 V35 C25 13 75 13 75 35 V49" />
            </g>

            {!isSuccess && !isError ? (
              <>
                <circle cx="50" cy="69" r="5" className="login-lock__keyhole" />
                <rect x="48" y="72" width="4" height="12" className="login-lock__keyhole" />
              </>
            ) : null}

            {isError ? (
              <g className="login-lock__error-mark">
                <line x1="41" y1="67" x2="59" y2="83" />
                <line x1="59" y1="67" x2="41" y2="83" />
              </g>
            ) : null}

            {isSuccess ? (
              <path d="M39 73 L48 82 L63 64" className="login-lock__check" />
            ) : null}
          </svg>
        </div>

        {hasEmail && !isSuccess && !isError ? (
          <div className={`login-key ${keyInserted ? "login-key--inserted" : ""}`}>
            <svg width="60" height="26" viewBox="0 0 60 26" fill="none">
              <rect x="18" y="10" width="30" height="6" rx="2" fill="#C0C0C0" />
              <rect x="20" y="16" width="4" height="6" fill="#C0C0C0" />
              <rect x="28" y="16" width="4" height="4" fill="#C0C0C0" />
              <rect x="36" y="16" width="4" height="6" fill="#C0C0C0" />
              <circle cx="52" cy="13" r="7" stroke="#C0C0C0" strokeWidth="3" fill="none" />
              <circle cx="52" cy="13" r="2" fill="#C0C0C0" />
              <rect x="18" y="10" width="30" height="2" rx="1" fill="rgba(255,255,255,0.4)" />
            </svg>
          </div>
        ) : null}

        <div className="login-lock__status">{statusText}</div>
      </div>
    </div>
  );
}
