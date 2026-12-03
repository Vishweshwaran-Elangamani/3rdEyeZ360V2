import React, { useCallback, useEffect, useRef, useState } from "react";
import { getCameraStream } from "../../services/cameraStream";

const CARD_WIDTH = 272;
const CARD_HEIGHT = 204;
const EDGE_GAP = 18;
const NATIVE_PREVIEW_INTERVAL_MS = 83; // ~12 FPS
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
        await videoRef.current.play().catch(() => {});
      }
      setStreamState("active");
    } catch (error) {
      console.error("Candidate camera preview unavailable", error);
      setStreamState("unavailable");
    }
  }, []);

  useEffect(() => {
    attachStream();
    return () => {
      if (videoRef.current) {
        videoRef.current.pause?.();
        videoRef.current.srcObject = null;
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
      if (streamState === "active" && video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth > 0 && video.videoHeight > 0) {
        frameInFlight = true;
        try {
          const canvas = canvasRef.current || document.createElement("canvas");
          canvasRef.current = canvas;
          if (canvas.width !== NATIVE_FRAME_WIDTH) canvas.width = NATIVE_FRAME_WIDTH;
          if (canvas.height !== NATIVE_FRAME_HEIGHT) canvas.height = NATIVE_FRAME_HEIGHT;
          const context = canvas.getContext("2d", { alpha: false, desynchronized: true });
          if (context) {
            context.save(); context.translate(canvas.width, 0); context.scale(-1, 1);
            context.drawImage(video, 0, 0, canvas.width, canvas.height); context.restore();
            const bytes = await canvasToBytes(canvas);
            if (!cancelled && bytes) window.electronAPI.updateCandidateCameraPreview(bytes);
          }
        } finally { frameInFlight = false; }
      }
      scheduleNextFrame();
    };

    window.electronAPI.showCandidateCameraPreview({
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      status: streamState,
    }).catch(() => {});
    publishFrame();

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      window.electronAPI?.hideCandidateCameraPreview?.().catch(() => {});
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
        style={{ position: "fixed", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
      />
    );
  }

  const active = streamState === "active";
  return (
    <aside
      aria-label="Draggable live camera preview"
      style={{
        position: "fixed",
        left: position.x,
        top: position.y,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        zIndex: 900,
        overflow: "hidden",
        borderRadius: 16,
        border: "1px solid rgba(160, 101, 255, 0.55)",
        background: "#090c16",
        boxShadow: "0 18px 48px rgba(0,0,0,.52), 0 0 0 1px rgba(91,140,255,.12)",
        userSelect: "none",
      }}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          height: 36,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 11px",
          cursor: "grab",
          background: "linear-gradient(90deg, rgba(91,140,255,.22), rgba(160,101,255,.18))",
          color: "#f4f6ff",
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: ".055em",
          touchAction: "none",
        }}
        title="Drag to move the live camera preview"
      >
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: active ? "#31d39a" : "#ff6b7a", boxShadow: active ? "0 0 10px #31d39a" : "none" }} />
          LIVE CAMERA
        </span>
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setPosition(defaultPosition())}
          title="Reset to bottom-left"
          aria-label="Reset camera preview to bottom-left"
          style={{ border: 0, background: "rgba(255,255,255,.08)", color: "#dfe5ff", borderRadius: 7, width: 25, height: 25, cursor: "pointer" }}
        >
          ↙
        </button>
      </div>
      <div style={{ position: "relative", height: CARD_HEIGHT - 36, background: "#020307" }}>
        <video ref={videoRef} autoPlay muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }} />
        {!active && (
          <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: 18, textAlign: "center", color: "#aeb7d0", background: "linear-gradient(145deg,#0d1120,#090b13)", fontSize: 12.5, lineHeight: 1.5 }}>
            {streamState === "loading" ? "Starting your camera preview…" : "Camera preview is unavailable. Keep the camera enabled for the assessment."}
          </div>
        )}
      </div>
    </aside>
  );
}
