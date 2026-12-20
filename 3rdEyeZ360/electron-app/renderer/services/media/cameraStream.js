import {
  FRAME_JPEG_QUALITY,
  HEALTH_EVENT_COOLDOWN_MS,
  MONITORING_FRAME_MAX_HEIGHT,
  MONITORING_FRAME_MAX_WIDTH,
  MONITORING_INTERVAL_MS,
  buildMonitoringPayload,
  createAudioMonitorController,
  getMonitoringMode,
  getSessionIdentifiers,
  isTrackLive,
  waitForVideoReady,
} from "./cameraMonitoringHelpers";

let stream = null;
let promise = null;
let monitoringInterval = null;
let monitoringVideo = null;
let monitoringCanvas = null;
let monitoringSession = null;
let listenersRegistered = false;
let streamHealthInterval = null;
let lastCameraUnavailableSentAt = 0;
let lastMicrophoneUnavailableSentAt = 0;

function sendCaptureHealthEvent(detail, message, candidateAction) {
  if (!window.electronAPI?.sendFrame || !monitoringSession) return;

  const now = Date.now();
  if (detail === "camera_unavailable") {
    if (now - lastCameraUnavailableSentAt < HEALTH_EVENT_COOLDOWN_MS) return;
    lastCameraUnavailableSentAt = now;
  } else if (detail === "mic_silent") {
    if (now - lastMicrophoneUnavailableSentAt < HEALTH_EVENT_COOLDOWN_MS) return;
    lastMicrophoneUnavailableSentAt = now;
  }

  window.electronAPI.sendFrame(
    buildMonitoringPayload(monitoringSession, {
      frame: null,
      captureHealthOnly: true,
      capture_health_only: true,
      detected: true,
      detectionType: detail,
      detection_type: detail,
      detail,
      message,
      candidateAction,
      candidate_action: candidateAction,
    }),
  );
}

const audioMonitor = createAudioMonitorController({
  getSession: () => monitoringSession,
  sendHealthEvent: sendCaptureHealthEvent,
});

function checkMediaTrackHealth() {
  const videoTrack = stream?.getVideoTracks?.()[0];
  const audioTrack = stream?.getAudioTracks?.()[0];

  if (!isTrackLive(videoTrack)) {
    sendCaptureHealthEvent(
      "camera_unavailable",
      "Camera is switched off or unavailable.",
      "Turn on the camera and keep it enabled.",
    );
  }
  if (!isTrackLive(audioTrack)) {
    sendCaptureHealthEvent(
      "mic_silent",
      "Microphone is switched off or unavailable.",
      "Enable the microphone and verify microphone permission.",
    );
  }
}

function stopStreamHealthMonitoring() {
  if (streamHealthInterval) {
    window.clearInterval(streamHealthInterval);
    streamHealthInterval = null;
  }
}

function startStreamHealthMonitoring(activeStream) {
  stopStreamHealthMonitoring();
  const videoTrack = activeStream?.getVideoTracks?.()[0];
  const audioTrack = activeStream?.getAudioTracks?.()[0];

  const onCameraUnavailable = () => {
    sendCaptureHealthEvent(
      "camera_unavailable",
      "Camera is switched off or unavailable.",
      "Turn on the camera and keep it enabled.",
    );
  };
  const onMicrophoneUnavailable = () => {
    sendCaptureHealthEvent(
      "mic_silent",
      "Microphone is switched off or unavailable.",
      "Enable the microphone and verify microphone permission.",
    );
  };

  videoTrack?.addEventListener("ended", onCameraUnavailable);
  videoTrack?.addEventListener("mute", onCameraUnavailable);
  audioTrack?.addEventListener("ended", onMicrophoneUnavailable);
  audioTrack?.addEventListener("mute", onMicrophoneUnavailable);

  streamHealthInterval = window.setInterval(checkMediaTrackHealth, MONITORING_INTERVAL_MS);
  checkMediaTrackHealth();
}

export async function getCameraStream() {
  if (stream?.active) return stream;
  if (promise) return promise;

  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access is unavailable.");
  }

  promise = navigator.mediaDevices
    .getUserMedia({
      video: {
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 30, max: 30 },
        facingMode: "user",
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    })
    .then((openedStream) => {
      stream = openedStream;
      return openedStream;
    })
    .finally(() => {
      promise = null;
    });

  return promise;
}

function captureCurrentFrame(session) {
  if (!monitoringVideo || !monitoringCanvas) return;

  const videoTrack = stream?.getVideoTracks?.()[0];
  if (!isTrackLive(videoTrack)) {
    sendCaptureHealthEvent(
      "camera_unavailable",
      "Camera is switched off or unavailable.",
      "Turn on the camera and keep it enabled.",
    );
    return;
  }

  if (!monitoringVideo.videoWidth || !monitoringVideo.videoHeight) {
    sendCaptureHealthEvent(
      "camera_unavailable",
      "No live camera image is available.",
      "Check the camera and keep camera permission enabled.",
    );
    return;
  }

  const ids = getSessionIdentifiers(session);
  if (!ids.assessmentId || !ids.candidateId || !ids.examId) return;

  const scale = Math.min(
    1,
    MONITORING_FRAME_MAX_WIDTH / monitoringVideo.videoWidth,
    MONITORING_FRAME_MAX_HEIGHT / monitoringVideo.videoHeight,
  );
  monitoringCanvas.width = Math.max(1, Math.round(monitoringVideo.videoWidth * scale));
  monitoringCanvas.height = Math.max(1, Math.round(monitoringVideo.videoHeight * scale));

  const context = monitoringCanvas.getContext("2d");
  if (!context) return;

  context.drawImage(monitoringVideo, 0, 0, monitoringCanvas.width, monitoringCanvas.height);
  const dataUrl = monitoringCanvas.toDataURL("image/jpeg", FRAME_JPEG_QUALITY);
  const frame = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
  window.electronAPI?.sendFrame?.(buildMonitoringPayload(session, { frame }));
}

function syncAudioMonitoringForMode() {
  if (!stream || !monitoringSession) return;
  if (getMonitoringMode(monitoringSession) === "full") {
    audioMonitor.start(stream, monitoringSession);
  } else {
    audioMonitor.stop();
  }
}

export async function startMonitoringCapture(session) {
  if (!window.electronAPI?.sendFrame) {
    console.warn("[MONITOR] electronAPI.sendFrame is not available. Monitoring cannot start.");
    return;
  }

  const ids = getSessionIdentifiers(session);
  if (!ids.assessmentId || !ids.candidateId || !ids.examId) return;

  if (monitoringInterval) {
    monitoringSession = {
      ...(monitoringSession || {}),
      ...session,
      ...ids,
      monitoringMode: getMonitoringMode(session),
    };
    syncAudioMonitoringForMode();
    return;
  }

  monitoringSession = {
    ...session,
    ...ids,
    monitoringMode: getMonitoringMode(session),
  };

  const activeStream = await getCameraStream();
  startStreamHealthMonitoring(activeStream);

  monitoringVideo = document.createElement("video");
  monitoringVideo.autoplay = true;
  monitoringVideo.muted = true;
  monitoringVideo.playsInline = true;
  monitoringVideo.className = "monitoring-capture-video";
  monitoringVideo.srcObject = activeStream;
  document.body.appendChild(monitoringVideo);

  monitoringCanvas = document.createElement("canvas");

  try {
    await monitoringVideo.play();
  } catch (error) {
    console.warn("[MONITOR] Video play warning", error);
  }

  await waitForVideoReady(monitoringVideo);
  syncAudioMonitoringForMode();
  captureCurrentFrame(monitoringSession);

  monitoringInterval = window.setInterval(() => {
    try {
      captureCurrentFrame(monitoringSession);
    } catch (error) {
      console.error("[MONITOR] Frame capture failed", error);
    }
  }, MONITORING_INTERVAL_MS);
}

export function stopMonitoringCapture(options = {}) {
  const { stopStream = false } = options;

  if (monitoringInterval) {
    window.clearInterval(monitoringInterval);
    monitoringInterval = null;
  }

  audioMonitor.stop();
  stopStreamHealthMonitoring();

  if (monitoringVideo) {
    try {
      monitoringVideo.pause();
      monitoringVideo.srcObject = null;
      monitoringVideo.remove();
    } catch (error) {
      console.warn("[MONITOR] Failed to clean monitoring video", error);
    }
    monitoringVideo = null;
  }

  monitoringCanvas = null;
  monitoringSession = null;
  lastCameraUnavailableSentAt = 0;
  lastMicrophoneUnavailableSentAt = 0;

  if (stopStream) stopCameraStream();
}

export function stopCameraStream() {
  stopMonitoringCapture({ stopStream: false });

  stream?.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch (error) {
      console.warn("[CAMERA] Failed to stop camera track", error);
    }
  });

  stream = null;
  promise = null;
}

export function registerWebcamCaptureListeners() {
  if (listenersRegistered) return;
  if (typeof window === "undefined" || !window.electronAPI) return;

  listenersRegistered = true;

  window.electronAPI.startWebcamCapture?.((session) => {
    startMonitoringCapture(session).catch((error) => {
      console.error("[MONITOR] Failed to start renderer webcam capture", error);
    });
  });

  window.electronAPI.stopWebcamCapture?.(() => {
    stopMonitoringCapture({ stopStream: false });
  });
}

export function getMonitoringCaptureState() {
  const audioState = audioMonitor.getState();
  return {
    hasStream: Boolean(stream?.active),
    frameCaptureRunning: Boolean(monitoringInterval),
    ...audioState,
    cameraTrackLive: isTrackLive(stream?.getVideoTracks?.()[0]),
    microphoneTrackLive: isTrackLive(stream?.getAudioTracks?.()[0]),
    monitoringMode: getMonitoringMode(monitoringSession),
    session: monitoringSession,
  };
}

registerWebcamCaptureListeners();
