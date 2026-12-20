import React from "react";
import NativeInterviewCall from "../../../components/interview/call/NativeInterviewCall";

export function ActiveExamStage({
  browserAreaRef,
  nativeLive,
  nativeAssignmentId,
  isPaused,
  isTemporaryInterview,
  identityBlocked,
  identityBlockDetails,
  browserError,
  allowedSitesCount,
}) {
  return (
    <div ref={browserAreaRef} className="active-exam__browser-area">
      {nativeLive ? (
        <NativeInterviewCall
          assignmentId={nativeAssignmentId}
          role="candidate"
          paused={isPaused}
        />
      ) : null}

      {identityBlocked ? (
        <div role="alert" aria-live="assertive" className="active-exam__identity-overlay">
          <div className="active-exam__identity-icon">
            <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.3 2.9 1.8 17a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 2.9a2 2 0 0 0-3.4 0Z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="active-exam__identity-kicker">Identity verification required</div>
          <h2 className="active-exam__identity-title">Different Person Detected</h2>
          <p className="active-exam__identity-desc">
            {identityBlockDetails?.message ||
              "The person currently visible does not match the validated PreCheck reference photo."}
          </p>
          <div className="active-exam__identity-note">
            Please ensure the registered candidate is present in front of the camera. The interview
            view remains blocked while identity verification is unresolved.
          </div>
          {identityBlockDetails?.similarity !== undefined &&
          identityBlockDetails?.similarity !== null ? (
            <div className="active-exam__identity-score">
              Comparison score: {Number(identityBlockDetails.similarity).toFixed(4)}
            </div>
          ) : null}
        </div>
      ) : null}

      {isPaused && !identityBlocked ? (
        <div className="active-exam__paused-overlay">
          <div className="active-exam__paused-rings">
            <span className="active-exam__paused-ring active-exam__paused-ring--outer" aria-hidden="true" />
            <span className="active-exam__paused-ring active-exam__paused-ring--inner" aria-hidden="true" />
            <div className="active-exam__paused-badge">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="#ffffff">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            </div>
          </div>

          <h2 className="active-exam__paused-title">
            {isTemporaryInterview ? "Interview Paused" : "Assessment Paused"}
          </h2>
          <p className="active-exam__paused-desc">
            {isTemporaryInterview
              ? "Your interviewer has paused the interview. Please stay available and wait for the session to resume."
              : "Your examiner has paused the assessment. Website access is locked while paused. Please stay available and wait for the exam to resume."}
          </p>
        </div>
      ) : null}

      {browserError && !isPaused && !identityBlocked ? (
        <div className="active-exam__browser-error" role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="active-exam__error-icon">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{browserError}</span>
        </div>
      ) : null}

      {!nativeLive && allowedSitesCount === 0 ? (
        <div className="active-exam__no-sites">
          <div className="active-exam__no-sites-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          </div>
          <div className="active-exam__no-sites-title">No allowed website configured</div>
          <div>Please contact your examiner if this state persists.</div>
        </div>
      ) : null}
    </div>
  );
}
