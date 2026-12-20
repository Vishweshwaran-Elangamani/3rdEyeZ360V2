import React, { useEffect, useRef, useState } from "react";
import useAuthStore from "../../store/authStore";
import useExamStore from "../../store/examStore";
import { loginWithCredentials } from "../../services/api/authApi";
import { LOCK_STATE, getFriendlyLoginError } from "./loginUtils";
import { LoginLockAnimation } from "./LoginLockAnimation";
import { LoginBrandingPanel } from "./LoginBrandingPanel";
import { LoginHandoffOverlay } from "./LoginHandoffOverlay";
import "../../styles/auth/Login.css";

export default function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [loading, setLoading] = useState(false);
  const [transitionPhase, setTransitionPhase] = useState("idle");
  const [showPassword, setShowPassword] = useState(false);
  const [lockState, setLockState] = useState(LOCK_STATE.IDLE);
  const transitionTimers = useRef([]);

  const setAuth = useAuthStore((s) => s.setAuth);
  const resetExam = useExamStore((s) => s.reset);

  const hasEmail = email.trim().length > 0;
  const hasPassword = password.trim().length > 0;

  useEffect(
    () => () => {
      transitionTimers.current.forEach((timerId) => window.clearTimeout(timerId));
    },
    [],
  );

  const clearErrorState = () => {
    if (lockState === LOCK_STATE.ERROR) {
      setLockState(LOCK_STATE.IDLE);
      setError("");
    }
  };

  const handleEmailChange = (event) => {
    const nextValue = event.target.value;
    setEmail(nextValue);
    if (emailError) setEmailError("");
    if (nextValue || password) clearErrorState();
  };

  const handlePasswordChange = (event) => {
    const nextValue = event.target.value;
    setPassword(nextValue);
    if (email || nextValue) clearErrorState();
  };

  const handleLogin = async () => {
    if (loading) return;

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!cleanEmail) {
      setEmailError("Please enter your email address.");
      setError("");
      setLockState(LOCK_STATE.ERROR);
      return;
    }

    if (!emailPattern.test(cleanEmail)) {
      setEmailError("That doesn't look like a valid email address.");
      setError("");
      setLockState(LOCK_STATE.ERROR);
      return;
    }

    if (!cleanPassword) {
      setEmailError("");
      setError("Please enter your password.");
      setLockState(LOCK_STATE.ERROR);
      return;
    }

    setEmailError("");
    setLoading(true);
    setError("");

    try {
      const data = await loginWithCredentials({
        email: cleanEmail,
        password: cleanPassword,
      });

      setLockState(LOCK_STATE.SUCCESS);
      setTransitionPhase("unlocking");

      const handoffTimer = window.setTimeout(() => {
        setTransitionPhase("handoff");
      }, 1800);

      const navigationTimer = window.setTimeout(() => {
        resetExam();
        setAuth(data.user, data.access_token, data.refresh_token);
        onLogin?.(data.user);
      }, 4000);

      transitionTimers.current = [handoffTimer, navigationTimer];
    } catch (loginError) {
      setError(getFriendlyLoginError(loginError));
      setLockState(LOCK_STATE.ERROR);
      setTransitionPhase("idle");
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    void handleLogin();
  };

  const pageModifier =
    transitionPhase === "handoff"
      ? "login-page--handoff"
      : transitionPhase === "unlocking"
        ? "login-page--unlocking"
        : "";

  return (
    <div className={`login-page ${pageModifier}`.trim()}>
      {transitionPhase === "handoff" ? <LoginHandoffOverlay /> : null}

      <LoginBrandingPanel />

      <div className="login-form-panel">
        <form onSubmit={handleSubmit} className="login-form" autoComplete="on">
          <LoginLockAnimation
            hasEmail={hasEmail}
            hasPassword={hasPassword}
            lockState={lockState}
          />

          <div className="login-form__header">
            <h1 className="login-form__title">Welcome back</h1>
            <p className="login-form__subtitle">Sign in to continue to your workspace</p>
          </div>

          {error ? (
            <div role="alert" className="login-alert">
              <span className="login-alert__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="9" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </span>
              <span>{error}</span>
            </div>
          ) : null}

          <div className="login-fields">
            <div>
              <label className="login-field-label">EMAIL ADDRESS</label>
              <div
                className={`login-field-control ${emailError ? "login-field-control--error" : ""}`.trim()}
              >
                <span className="login-field-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                </span>
                <input
                  className="login-input"
                  value={email}
                  onChange={handleEmailChange}
                  type="text"
                  inputMode="email"
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? "login-email-error" : undefined}
                  placeholder="Enter your email"
                  autoComplete="username"
                  disabled={loading}
                />
              </div>
              {emailError ? (
                <div id="login-email-error" role="alert" className="login-field-error">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{emailError}</span>
                </div>
              ) : null}
            </div>

            <div>
              <label className="login-field-label">PASSWORD</label>
              <div className="login-field-control">
                <span className="login-field-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <input
                  className="login-input login-input--password"
                  value={password}
                  onChange={handlePasswordChange}
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="login-password-toggle"
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`login-btn login-btn--${transitionPhase}`}
            >
              <span className="login-btn__shine" aria-hidden="true" />
              {loading ? <span className="login-btn__spinner" aria-hidden="true" /> : null}
              <span className="login-btn__label">
                {transitionPhase === "unlocking" || transitionPhase === "handoff"
                  ? "Access granted"
                  : loading
                    ? "Signing in..."
                    : "Sign In"}
              </span>
              {!loading && transitionPhase === "idle" ? (
                <svg
                  className="login-btn__arrow"
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h13" />
                  <path d="m13 6 6 6-6 6" />
                </svg>
              ) : null}
              {transitionPhase === "unlocking" && !loading ? (
                <svg
                  className="login-btn__check"
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
              ) : null}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
