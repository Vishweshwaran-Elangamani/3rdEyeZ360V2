import React, { useEffect, useRef } from "react";
import NativeInterviewCall from "../call/NativeInterviewCall";

function LiveVideoFeed({ stream, status, waitingForStart = false }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (!videoRef.current) return;
    videoRef.current.srcObject = stream || null;
    if (stream) {
      videoRef.current.play().catch((playError) => {
        console.warn("Live monitor video autoplay prevented:", playError);
      });
    }
  }, [stream]);

  const badgeText = stream
    ? waitingForStart
      ? "● IN WAITING ROOM · LIVE"
      : "● LIVE"
    : waitingForStart
      ? "● WAITING FOR CANDIDATE"
      : "● CONNECTING";

  const badgeModifier = stream
    ? "iv-mon__badge--live"
    : waitingForStart
      ? "iv-mon__badge--waiting"
      : "iv-mon__badge--connecting";

  return (
    <div className="iv-mon__video-shell">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`iv-mon__video ${stream ? "" : "iv-mon__video--hidden"}`}
      />
      {!stream ? (
        <div className="iv-mon__video-empty">
          <div>
            <div className="iv-mon__video-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 7l-7 5 7 5V7z" />
                <rect x="1" y="5" width="15" height="14" rx="2" />
              </svg>
            </div>
            <b className="iv-mon__video-heading">
              {waitingForStart
                ? "Waiting for candidate to join the waiting room"
                : "Waiting for candidate camera"}
            </b>
            <div className="iv-mon__video-sub">
              {waitingForStart
                ? "Candidate's live camera will appear here as soon as they enter the waiting screen."
                : `Connection: ${status}`}
            </div>
          </div>
        </div>
      ) : null}

      <span className={`iv-mon__badge ${badgeModifier}`}>{badgeText}</span>

      {waitingForStart && stream ? (
        <div className="iv-mon__waiting-bar">
          <span>Candidate is ready in the waiting room.</span>
          <span className="iv-mon__waiting-cta">Click Start Interview to begin the live call</span>
        </div>
      ) : null}
    </div>
  );
}

export function LiveMonitorStage({
  assignmentId,
  candidateEmail,
  nativeLive,
  showNativeCall,
  isPaused,
  isCompleted,
  live,
}) {
  return (
    <section className="iv-mon__stage-card">
      <div className="iv-mon__stage-head">
        <div>
          <h3 className="iv-mon__stage-title">
            {nativeLive
              ? showNativeCall
                ? "Native Live Interview"
                : "Candidate Waiting Room Preview"
              : "Live Candidate Camera"}
          </h3>
          <div className="iv-mon__stage-sub">{candidateEmail}</div>
        </div>
        <span
          className={`iv-mon__stream-pill ${
            live.stream ? "iv-mon__stream-pill--live" : "iv-mon__stream-pill--idle"
          }`}
        >
          {!showNativeCall && live.stream ? "In Waiting Room" : live.status}
        </span>
      </div>

      {showNativeCall ? (
        <div className="iv-mon__native-wrap">
          <NativeInterviewCall assignmentId={assignmentId} role="interviewer" paused={isPaused} />
        </div>
      ) : (
        <LiveVideoFeed
          stream={live.stream}
          status={live.status}
          waitingForStart={nativeLive && !isCompleted}
        />
      )}
    </section>
  );
}
