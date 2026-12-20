import React, { useCallback, useEffect, useRef, useState } from "react";
import { getCameraStream } from "../../services/media/cameraStream";
import "../../styles/candidate/FloatingCameraPreview.css";

const CARD_WIDTH = 272;
const CARD_HEIGHT = 204;
const EDGE_GAP = 18;
const NATIVE_PREVIEW_INTERVAL_MS = 83;
const NATIVE_FRAME_WIDTH = 272;
const NATIVE_FRAME_HEIGHT = 168;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function defaultPosition() {
  return {
    x: EDGE_GAP,
    y: Math.max(EDGE_GAP, window.innerHeight - CARD_HEIGHT - EDGE_GAP),
  };
}

export default function FloatingCameraPreview({ nativeOverlay = false }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const [streamState, setStreamState] = useState("loading");
  const [position, setPosition] = useState(defaultPosition);

  const attachStream = useCallback(async () => {
    try {
      setStreamState("loading");
      const stream = await getCameraStream();
      const track = stream?.getVideoTracks?.()[0];
      if (!track || track.readyState !== "live") {
        throw new Error("Camera stream is unavailable");
      }
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch((playError) => {
          console.warn("Floating camera autoplay prevented:", playError);
        });
      }
      setStreamState("active");
    } catch (error) {
      console.error("Candidate camera preview unavailable", error);
      setStreamState("unavailable");
    }
  }, []);

  useEffect(() => {
    const startTimer = window.setTimeout(() => {
      void attachStream();
    }, 0);
    const videoEl = videoRef.current;
    return () => {
      window.clearTimeout(startTimer);
      if (videoEl) {
        videoEl.pause?.();
        videoEl.srcObject = null;
      }
    };
  }, [attachStream]);

  useEffect(() => {
    if (nativeOverlay) return undefined;
    const keepInsideViewport = () => {
      setPosition((current) => ({
        x: clamp(current.x, EDGE_GAP, window.innerWidth - CARD_WIDTH - EDGE_GAP),
        y: clamp(current.y, EDGE_GAP, window.innerHeight - CARD_HEIGHT - EDGE_GAP),
      }));
    };
    window.addEventListener("resize", keepInsideViewport);
    return () => window.removeEventListener("resize", keepInsideViewport);
  }, [nativeOverlay]);

  useEffect(() => {
    if (!nativeOverlay || !window.electronAPI?.showCandidateCameraPreview) {
      return undefined;
    }
    let cancelled = false;
    let timer = null;
    let frameInFlight = false;
    let nextFrameAt = performance.now();

    const canvasToBytes = (canvas) =>
      new Promise((resolve) => {
        canvas.toBlob(
          async (blob) => resolve(blob ? new Uint8Array(await blob.arrayBuffer()) : null),
          "image/webp",
          0.62,
        );
      });

    const scheduleNextFrame = () => {
      if (cancelled) return;
      const now = performance.now();
      nextFrameAt = Math.max(nextFrameAt + NATIVE_PREVIEW_INTERVAL_MS, now);
      timer = window.setTimeout(publishFrame, Math.max(0, nextFrameAt - now));
    };

    const publishFrame = async () => {
      if (cancelled) return;
      if (frameInFlight || document.hidden) {
        scheduleNextFrame();
        return;
      }
      const video = videoRef.current;
      if (
        streamState === "active" &&
        video &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        frameInFlight = true;
        try {
          const canvas = canvasRef.current || document.createElement("canvas");
          canvasRef.current = canvas;
          if (canvas.width !== NATIVE_FRAME_WIDTH) canvas.width = NATIVE_FRAME_WIDTH;
          if (canvas.height !== NATIVE_FRAME_HEIGHT) canvas.height = NATIVE_FRAME_HEIGHT;
          const context = canvas.getContext("2d", { alpha: false, desynchronized: true });
          if (context) {
            context.save();
            context.translate(canvas.width, 0);
            context.scale(-1, 1);
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            context.restore();
            const bytes = await canvasToBytes(canvas);
            if (!cancelled && bytes) window.electronAPI.updateCandidateCameraPreview(bytes);
          }
        } finally {
          frameInFlight = false;
        }
      }
      scheduleNextFrame();
    };

    window.electronAPI
      .showCandidateCameraPreview({
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        status: streamState,
      })
      .catch((error) => {
        console.warn("Unable to show native camera preview:", error);
      });
    void publishFrame();

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      window.electronAPI?.hideCandidateCameraPreview?.().catch((error) => {
        console.warn("Unable to hide native camera preview:", error);
      });
    };
  }, [nativeOverlay, streamState]);

  const onPointerDown = (event) => {
    if (nativeOverlay || event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - position.x,
      offsetY: event.clientY - position.y,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPosition({
      x: clamp(event.clientX - drag.offsetX, EDGE_GAP, window.innerWidth - CARD_WIDTH - EDGE_GAP),
      y: clamp(event.clientY - drag.offsetY, EDGE_GAP, window.innerHeight - CARD_HEIGHT - EDGE_GAP),
    });
  };

  const onPointerUp = (event) => {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  if (nativeOverlay) {
    return (
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-hidden="true"
        className="floating-cam__hidden-video"
      />
    );
  }

  const isActive = streamState === "active";

  return (
    <aside
      aria-label="Draggable live camera preview"
      className="floating-cam"
      style={{
        "--cam-x": `${position.x}px`,
        "--cam-y": `${position.y}px`,
      }}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="floating-cam__header"
        title="Drag to move the live camera preview"
      >
        <span className="floating-cam__title">
          <span
            className={`floating-cam__dot ${
              isActive ? "floating-cam__dot--live" : "floating-cam__dot--offline"
            }`}
          />
          LIVE CAMERA
        </span>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setPosition(defaultPosition())}
          title="Reset to bottom-left"
          aria-label="Reset camera preview to bottom-left"
          className="floating-cam__reset"
        >
          ↙
        </button>
      </div>
      <div className="floating-cam__stage">
        <video ref={videoRef} autoPlay muted playsInline className="floating-cam__video" />
        {!isActive ? (
          <div className="floating-cam__fallback">
            {streamState === "loading"
              ? "Starting your camera preview…"
              : "Camera preview is unavailable. Keep the camera enabled for the assessment."}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
