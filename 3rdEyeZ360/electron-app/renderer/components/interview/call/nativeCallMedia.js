import { getCameraStream } from "../../../services/media/cameraStream";

export async function acquireNativeCallStream(role) {
  if (role === "candidate") {
    const monitoring = await getCameraStream();
    const videoTrack = monitoring
      .getVideoTracks()
      .find((track) => track.readyState === "live")
      ?.clone();
    const audioTrack = monitoring
      .getAudioTracks()
      .find((track) => track.readyState === "live")
      ?.clone();

    const stream = new MediaStream([videoTrack, audioTrack].filter(Boolean));
    if (!stream.getTracks().length) {
      throw new Error("Monitoring camera and microphone are unavailable.");
    }
    return { stream, warning: "" };
  }

  const tracks = [];
  try {
    const camera = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    tracks.push(...camera.getVideoTracks());
  } catch (cameraError) {
    console.warn("[NATIVE INTERVIEW] Interviewer camera unavailable", cameraError);
  }

  try {
    const microphone = await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    tracks.push(...microphone.getAudioTracks());
  } catch (microphoneError) {
    console.warn("[NATIVE INTERVIEW] Interviewer microphone unavailable", microphoneError);
  }

  const stream = new MediaStream(tracks);
  const warning = tracks.length
    ? ""
    : "Interviewer camera/microphone unavailable — connected in view-only mode.";
  return { stream, warning };
}

export async function restoreCandidateLiveTrack({ kind, localStream, selfVideo, peerConnection }) {
  if (!localStream) return;
  const existing = localStream.getTracks().find((t) => t.kind === kind && t.readyState === "live");
  if (existing) {
    existing.enabled = true;
    return;
  }
  try {
    const monitoring = await getCameraStream();
    const sourceTracks =
      kind === "video" ? monitoring.getVideoTracks() : monitoring.getAudioTracks();
    const cloned = sourceTracks.find((t) => t.readyState === "live")?.clone();
    if (!cloned) return;
    cloned.enabled = true;

    for (const oldTrack of localStream.getTracks().filter((t) => t.kind === kind)) {
      localStream.removeTrack(oldTrack);
      try {
        oldTrack.stop();
      } catch (stopError) {
        console.warn("[NATIVE INTERVIEW] Unable to stop replaced track:", stopError);
      }
    }

    localStream.addTrack(cloned);
    if (selfVideo) {
      selfVideo.srcObject = localStream;
      selfVideo.play().catch((playError) => {
        console.warn("[NATIVE INTERVIEW] Self preview play prevented:", playError);
      });
    }
    if (peerConnection) {
      const sender = peerConnection.getSenders().find((s) => s.track?.kind === kind);
      if (sender) {
        await sender.replaceTrack(cloned);
      } else {
        peerConnection.addTrack(cloned, localStream);
      }
    }
  } catch (restoreError) {
    console.warn(`[NATIVE INTERVIEW] Could not restore ${kind} track`, restoreError);
  }
}

export function attachRemoteTrack(videoEl, event) {
  if (!videoEl) return;
  if (event.streams && event.streams[0]) {
    videoEl.srcObject = event.streams[0];
  } else {
    const stream =
      videoEl.srcObject instanceof MediaStream ? videoEl.srcObject : new MediaStream();
    if (!stream.getTracks().some((track) => track.id === event.track.id)) {
      stream.addTrack(event.track);
    }
    videoEl.srcObject = stream;
  }
  videoEl.play().catch((playError) => {
    console.warn("[NATIVE INTERVIEW] Remote video autoplay prevented:", playError);
  });
}
