import React, { useRef } from "react";
import { useNativeInterviewCall } from "./useNativeInterviewCall";
import "../../../styles/interview/NativeInterviewCall.css";

export default function NativeInterviewCall({ assignmentId, role, paused = false }) {
  const selfRef = useRef(null);
  const otherRef = useRef(null);

  const {
    connected,
    error,
    localVideo,
    localAudio,
    remoteVideoAllowed,
    remoteAudioAllowed,
    restricted,
    toggleMedia,
    restrictCandidate,
  } = useNativeInterviewCall({ assignmentId, role, selfRef, otherRef });

  return (
    <section className="iv-call">
      <div className="iv-call__header">
        <b>3rdEyeZ360 Live Interview</b>
        <span aria-live="polite">{connected}</span>
      </div>

      <div className="iv-call__stage">
        <video ref={otherRef} autoPlay playsInline className="iv-call__remote-video" />
        {paused ? (
          <div className="iv-call__paused-overlay">
            Interview Paused
            <br />
            Waiting for the interviewer to resume
          </div>
        ) : null}
        <div className="iv-call__pip">
          <video ref={selfRef} muted autoPlay playsInline className="iv-call__self-video" />
        </div>
      </div>

      <div className="iv-call__controls">
        <button
          type="button"
          className="iv-call__btn"
          disabled={restricted.video}
          onClick={() => toggleMedia("video")}
        >
          {restricted.video
            ? "Camera disabled by interviewer"
            : localVideo
              ? "Turn camera off"
              : "Turn camera on"}
        </button>

        <button
          type="button"
          className="iv-call__btn"
          disabled={restricted.audio}
          onClick={() => toggleMedia("audio")}
        >
          {restricted.audio
            ? "Muted by interviewer"
            : localAudio
              ? "Mute microphone"
              : "Unmute microphone"}
        </button>

        {role === "interviewer" ? (
          <>
            <button
              type="button"
              className="iv-call__btn"
              onClick={() => restrictCandidate("video", !remoteVideoAllowed)}
            >
              {remoteVideoAllowed ? "Turn off candidate camera" : "Turn on candidate camera"}
            </button>
            <button
              type="button"
              className="iv-call__btn"
              onClick={() => restrictCandidate("audio", !remoteAudioAllowed)}
            >
              {remoteAudioAllowed ? "Mute candidate" : "Unmute candidate"}
            </button>
          </>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="iv-call__error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
