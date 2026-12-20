export const MONITORING_INTERVAL_MS = 500;
export const FRAME_JPEG_QUALITY = 0.68;
export const MONITORING_FRAME_MAX_WIDTH = 512;
export const MONITORING_FRAME_MAX_HEIGHT = 288;
export const AUDIO_CHUNK_MS = 2500;
export const HEALTH_EVENT_COOLDOWN_MS = 5000;

const AUDIO_MIME_TYPE_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/ogg",
];

function normaliseSessionValue(session, ...keys) {
  for (const key of keys) {
    const value = session?.[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return null;
}

export function getSessionIdentifiers(session) {
  return {
    assessmentId: normaliseSessionValue(session, "assessmentId", "assessmentid", "assessment_id"),
    candidateId: normaliseSessionValue(session, "candidateId", "candidateid", "candidate_id"),
    examId: normaliseSessionValue(session, "examId", "examid", "exam_id"),
  };
}

export function getSessionToken(session) {
  return normaliseSessionValue(session, "token", "accessToken", "access_token");
}

export function getSessionId(session) {
  return normaliseSessionValue(session, "sessionId", "sessionid", "session_id");
}

export function getMonitoringMode(session) {
  const mode = String(
    normaliseSessionValue(session, "monitoringMode", "monitoring_mode") || "full",
  ).toLowerCase();
  return mode === "basic" ? "basic" : "full";
}

export function isTrackLive(track) {
  return Boolean(
    track && track.readyState === "live" && track.enabled === true && track.muted !== true,
  );
}

export function waitForVideoReady(video) {
  return new Promise((resolve, reject) => {
    if (!video) {
      reject(new Error("Camera video element is unavailable"));
      return;
    }
    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      resolve();
      return;
    }

    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener("loadedmetadata", onReady);
      video.removeEventListener("canplay", onReady);
    };

    const onReady = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        cleanup();
        resolve();
      }
    };

    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("Camera video did not become ready."));
    }, 7000);

    video.addEventListener("loadedmetadata", onReady);
    video.addEventListener("canplay", onReady);
  });
}

export function getSupportedAudioMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  for (const mimeType of AUDIO_MIME_TYPE_CANDIDATES) {
    try {
      if (MediaRecorder.isTypeSupported(mimeType)) return mimeType;
    } catch (error) {
      console.warn("[AUDIO MONITOR] MIME support check failed:", mimeType, error);
    }
  }
  return "";
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const value = String(reader.result || "");
      resolve(value.includes(",") ? value.split(",").pop() : value);
    };
    reader.onerror = () => reject(reader.error || new Error("Failed to read audio blob."));
    reader.readAsDataURL(blob);
  });
}

export function buildMonitoringPayload(session, extra = {}) {
  const ids = getSessionIdentifiers(session);
  const timestamp = new Date().toISOString();
  const monitoringMode = getMonitoringMode(session);

  return {
    ...extra,
    assessmentId: ids.assessmentId,
    candidateId: ids.candidateId,
    examId: ids.examId,
    assessmentid: ids.assessmentId,
    candidateid: ids.candidateId,
    examid: ids.examId,
    token: getSessionToken(session),
    sessionId: getSessionId(session),
    sessionid: getSessionId(session),
    monitoringMode,
    monitoring_mode: monitoringMode,
    timestamp,
  };
}

export function createAudioMonitorController({ getSession, sendHealthEvent }) {
  let audioRecorder = null;
  let audioRecorderMimeType = "";
  let audioCaptureSupported = false;

  const sendAudioChunk = async (blob, session) => {
    if (!blob || blob.size <= 0) return;
    if (getMonitoringMode(session) !== "full") return;
    if (!window.electronAPI?.sendAudio) {
      console.warn(
        "[AUDIO MONITOR] electronAPI.sendAudio is not available. Audio chunk was not sent.",
      );
      return;
    }

    const ids = getSessionIdentifiers(session);
    if (!ids.assessmentId || !ids.candidateId || !ids.examId) {
      console.warn("[AUDIO MONITOR] Skipping audio because session identifiers are missing.", {
        session,
        ids,
      });
      return;
    }

    try {
      const audioChunk = await blobToBase64(blob);
      const payload = buildMonitoringPayload(session, {
        audio_chunk: audioChunk,
        audioChunk,
        mimeType: blob.type || audioRecorderMimeType || "audio/webm",
        size: blob.size,
      });
      window.electronAPI.sendAudio(payload);
    } catch (error) {
      console.error("[AUDIO MONITOR] Failed to send audio chunk", error);
    }
  };

  const stop = () => {
    if (!audioRecorder) return;
    try {
      if (audioRecorder.state !== "inactive") audioRecorder.stop();
    } catch (error) {
      console.warn("[AUDIO MONITOR] Failed to stop audio recorder", error);
    }
    audioRecorder = null;
    audioRecorderMimeType = "";
    audioCaptureSupported = false;
  };

  const start = (activeStream, session) => {
    if (getMonitoringMode(session) !== "full") {
      stop();
      return;
    }
    if (audioRecorder && audioRecorder.state !== "inactive") return;
    if (typeof MediaRecorder === "undefined") {
      console.warn("[AUDIO MONITOR] MediaRecorder is not available in this renderer.");
      audioCaptureSupported = false;
      return;
    }

    const audioTracks = activeStream?.getAudioTracks?.() || [];
    if (!audioTracks.length) {
      console.warn("[AUDIO MONITOR] No microphone track found in media stream.");
      audioCaptureSupported = false;
      sendHealthEvent(
        "mic_silent",
        "No microphone track is available.",
        "Enable the microphone and verify microphone permission.",
      );
      return;
    }
    if (!window.electronAPI?.sendAudio) {
      console.warn("[AUDIO MONITOR] sendAudio IPC is not available yet.");
      audioCaptureSupported = false;
      return;
    }

    audioRecorderMimeType = getSupportedAudioMimeType();
    try {
      const options = audioRecorderMimeType ? { mimeType: audioRecorderMimeType } : undefined;
      audioRecorder = new MediaRecorder(new MediaStream(audioTracks), options);
      audioCaptureSupported = true;
      audioRecorder.ondataavailable = (event) => {
        if (!event.data || event.data.size <= 0) return;
        void sendAudioChunk(event.data, getSession() || session);
      };
      audioRecorder.onerror = (event) => {
        console.error("[AUDIO MONITOR] MediaRecorder error", event?.error || event);
      };
      audioRecorder.start(AUDIO_CHUNK_MS);
    } catch (error) {
      audioCaptureSupported = false;
      audioRecorder = null;
      console.error("[AUDIO MONITOR] Failed to start audio monitoring", error);
    }
  };

  const getState = () => ({
    audioCaptureRunning: Boolean(audioRecorder && audioRecorder.state !== "inactive"),
    audioCaptureSupported,
    audioMimeType: audioRecorder?.mimeType || audioRecorderMimeType || "",
  });

  return { start, stop, getState };
}
