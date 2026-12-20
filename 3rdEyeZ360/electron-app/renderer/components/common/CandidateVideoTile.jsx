import React, { useEffect, useMemo, useRef, useState } from "react";
import "../../styles/common/CandidateVideoTile.css";

function getConnectionStatusText({ isLive, hasLiveVideoTrack, connectionState }) {
  if (isLive) return "Live";
  if (hasLiveVideoTrack) return "Starting video...";
  if (["requesting", "connecting", "retrying", "new"].includes(connectionState)) {
    return "Connecting camera...";
  }
  if (connectionState === "failed") return "Camera connection failed";
  if (connectionState === "disconnected") return "Camera reconnecting...";
  return "No camera signal";
}

export default function CandidateVideoTile({
  candidate,
  stream,
  connectionState,
  selected,
  onClick,
  theme,
}) {
  const videoRef = useRef(null);
  const attachedStreamRef = useRef(null);
  const playAttemptRef = useRef(0);
  const retryTimerRef = useRef(null);
  const [playingStream, setPlayingStream] = useState(null);

  const hasLiveVideoTrack = useMemo(
    () => Boolean(stream?.getVideoTracks?.().some((track) => track.readyState === "live")),
    [stream],
  );

  const videoPlaying = Boolean(stream && playingStream === stream);
  const isLive =
    hasLiveVideoTrack &&
    videoPlaying &&
    connectionState !== "failed" &&
    connectionState !== "closed";

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;

    let disposed = false;
    const attemptId = ++playAttemptRef.current;

    const clearRetry = () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };

    const tryPlay = async () => {
      if (
        disposed ||
        attemptId !== playAttemptRef.current ||
        !video.srcObject ||
        !hasLiveVideoTrack
      ) {
        return;
      }

      try {
        await video.play();
        if (!disposed && attemptId === playAttemptRef.current) {
          setPlayingStream(stream);
        }
      } catch (error) {
        if (disposed || attemptId !== playAttemptRef.current) return;
        if (error?.name === "AbortError") {
          clearRetry();
          retryTimerRef.current = window.setTimeout(() => void tryPlay(), 150);
          return;
        }
        if (error?.name !== "NotAllowedError") {
          console.warn("Candidate video playback failed:", error);
        }
        setPlayingStream(null);
      }
    };

    const handlePlaying = () => {
      if (!disposed && attemptId === playAttemptRef.current) {
        setPlayingStream(stream);
      }
    };

    const handleStop = () => {
      if (!disposed && attemptId === playAttemptRef.current) {
        setPlayingStream(null);
      }
    };

    const handleLoadedMetadata = () => {
      void tryPlay();
    };

    video.addEventListener("playing", handlePlaying);
    video.addEventListener("pause", handleStop);
    video.addEventListener("ended", handleStop);
    video.addEventListener("loadedmetadata", handleLoadedMetadata);

    if (stream && attachedStreamRef.current !== stream) {
      attachedStreamRef.current = stream;
      video.srcObject = stream;
    } else if (!stream && attachedStreamRef.current !== null) {
      attachedStreamRef.current = null;
      video.srcObject = null;
    }

    if (stream && video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      void tryPlay();
    }

    return () => {
      disposed = true;
      clearRetry();
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("pause", handleStop);
      video.removeEventListener("ended", handleStop);
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
    };
  }, [stream, hasLiveVideoTrack]);

  useEffect(
    () => () => {
      playAttemptRef.current += 1;
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      const video = videoRef.current;
      if (video) {
        video.pause();
        video.srcObject = null;
      }
      attachedStreamRef.current = null;
    },
    [],
  );

  const candidateName = candidate?.candidatename || "Candidate";
  const candidateInitial = String(candidateName).trim().charAt(0).toUpperCase();
  const statusText = getConnectionStatusText({ isLive, hasLiveVideoTrack, connectionState });
  const tileStateClass = selected
    ? "cand-video-tile--selected"
    : isLive
      ? "cand-video-tile--live"
      : "";

  return (
    <button
      type="button"
      data-theme={theme?.name}
      onClick={onClick}
      aria-label={`Open monitoring details for ${candidateName}`}
      className={`cand-video-tile ${tileStateClass}`.trim()}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        disablePictureInPicture
        className={`cand-video-tile__video ${
          hasLiveVideoTrack ? "" : "cand-video-tile__video--hidden"
        }`.trim()}
      />

      {!isLive ? (
        <div className="cand-video-tile__placeholder">
          <div className="cand-video-tile__avatar">{candidateInitial}</div>
          <div className="cand-video-tile__status-text">{statusText}</div>
        </div>
      ) : null}

      <div className="cand-video-tile__footer">
        <div className="cand-video-tile__footer-row">
          <span
            className={`cand-video-tile__dot ${
              isLive ? "cand-video-tile__dot--live" : "cand-video-tile__dot--offline"
            }`}
          />
          <span className="cand-video-tile__name">{candidateName}</span>
          <span
            className={`cand-video-tile__badge ${
              isLive ? "cand-video-tile__badge--live" : "cand-video-tile__badge--offline"
            }`}
          >
            {isLive ? "Live" : "Offline"}
          </span>
        </div>
      </div>
    </button>
  );
}
