import { getCameraStream, stopCameraStream } from "./cameraStream";
import {
  CANDIDATE_RTC_CONFIG,
  configureVideoSenderQuality,
  examinerKey,
  getCameraSnapshot,
  isCameraStreamLive,
  matchesCandidateIdentity,
  readField,
  rtcLog,
  rtcLogError,
} from "./candidateWebRTCHelpers";

let socket = null;
let identity = null;
let mediaStream = null;

const peers = new Map();
const pendingIce = new Map();
let cameraReadyTimer = null;

function emit(eventName, payload) {
  if (!socket?.connected) return false;
  socket.emit(eventName, payload);
  return true;
}

function closePeer(key, notify = false) {
  const peer = peers.get(key);
  if (peer) {
    peer.onicecandidate = null;
    peer.onconnectionstatechange = null;
    peer.oniceconnectionstatechange = null;
    try {
      peer.close();
    } catch (error) {
      rtcLogError("peer close failed", error);
    }
  }
  peers.delete(key);
  pendingIce.delete(key);

  if (notify && identity) {
    emit("webrtc_camera_status", { ...identity, examinerid: key, status: "closed" });
  }
}

async function ensureCameraStream() {
  if (isCameraStreamLive(mediaStream)) return mediaStream;
  mediaStream = await getCameraStream();
  return mediaStream;
}

function announceCameraReady() {
  if (!identity || !isCameraStreamLive(mediaStream)) return false;
  return emit("webrtc_camera_ready", { ...identity, camera: true });
}

function stopCameraReadyAnnouncements() {
  if (cameraReadyTimer) {
    window.clearInterval(cameraReadyTimer);
    cameraReadyTimer = null;
  }
}

function startCameraReadyAnnouncements() {
  stopCameraReadyAnnouncements();
  announceCameraReady();
  cameraReadyTimer = window.setInterval(() => {
    if (socket?.connected && identity && isCameraStreamLive(mediaStream)) {
      announceCameraReady();
    }
  }, 3000);
}

function handleSocketConnect() {
  startCameraReadyAnnouncements();
}

function handleSocketDisconnect(reason) {
  rtcLog("socket disconnected", { reason, socketId: socket?.id, identity });
}

async function handleStreamRequest(payload = {}) {
  if (!matchesCandidateIdentity(identity, payload) || !socket) return;

  const key = examinerKey(payload);
  closePeer(key, false);

  let peer = null;
  try {
    const stream = await ensureCameraStream();
    if (!matchesCandidateIdentity(identity, payload) || !socket) return;

    closePeer(key, false);
    peer = new RTCPeerConnection(CANDIDATE_RTC_CONFIG);
    peers.set(key, peer);

    for (const track of stream.getTracks()) {
      if (peers.get(key) !== peer || peer.signalingState === "closed") return;
      const sender = peer.addTrack(track, stream);
      if (track.kind === "video") await configureVideoSenderQuality(sender);
    }

    const targetExaminerId = readField(payload, "examinerid", "examiner_id");

    peer.onicecandidate = (event) => {
      if (peers.get(key) !== peer || !event.candidate) return;
      emit("webrtc_ice_candidate", {
        ...identity,
        examinerid: targetExaminerId,
        target: "examiner",
        candidate: event.candidate.toJSON(),
      });
    };

    peer.onconnectionstatechange = () => {
      if (peers.get(key) !== peer) return;
      emit("webrtc_camera_status", {
        ...identity,
        examinerid: targetExaminerId,
        status: peer.connectionState,
      });
      if (peer.connectionState === "failed" || peer.connectionState === "closed") {
        closePeer(key, false);
      }
    };

    peer.oniceconnectionstatechange = () => {
      if (peers.get(key) !== peer) return;
      if (peer.iceConnectionState === "failed") closePeer(key, false);
    };

    const peerStillActive = () =>
      Boolean(socket && identity && peers.get(key) === peer && peer.signalingState !== "closed");

    if (!peerStillActive()) return;
    const offer = await peer.createOffer();
    if (!peerStillActive()) return;
    await peer.setLocalDescription(offer);
    if (!peerStillActive()) return;

    emit("webrtc_offer", {
      ...identity,
      examinerid: targetExaminerId,
      offer: peer.localDescription.toJSON(),
    });
  } catch (error) {
    if (peer && (peers.get(key) !== peer || peer.signalingState === "closed")) return;
    rtcLogError("failed to create/send offer", error);
    if (peers.get(key) === peer) closePeer(key, false);
  }
}

async function handleAnswer(payload = {}) {
  if (!matchesCandidateIdentity(identity, payload) || !payload.answer) return;

  const key = examinerKey(payload);
  const peer = peers.get(key);
  if (!peer || peer.signalingState === "closed") return;

  try {
    await peer.setRemoteDescription(payload.answer);
    for (const candidate of pendingIce.get(key) || []) {
      await peer.addIceCandidate(candidate);
    }
    pendingIce.delete(key);
  } catch (error) {
    rtcLogError("failed to apply answer", error);
  }
}

async function handleIceCandidate(payload = {}) {
  if (
    !matchesCandidateIdentity(identity, payload) ||
    payload.target !== "candidate" ||
    !payload.candidate
  ) {
    return;
  }

  const key = examinerKey(payload);
  const peer = peers.get(key);

  if (!peer || !peer.remoteDescription) {
    pendingIce.set(key, [...(pendingIce.get(key) || []), payload.candidate]);
    return;
  }

  try {
    await peer.addIceCandidate(payload.candidate);
  } catch (error) {
    rtcLogError("failed to apply ICE candidate", error);
  }
}

function handleStopStream(payload = {}) {
  if (!matchesCandidateIdentity(identity, payload)) return;
  closePeer(examinerKey(payload), false);
}

function removeSocketListeners(targetSocket = socket) {
  if (!targetSocket) return;
  targetSocket.off("webrtc_request_stream", handleStreamRequest);
  targetSocket.off("webrtc_answer", handleAnswer);
  targetSocket.off("webrtc_ice_candidate", handleIceCandidate);
  targetSocket.off("webrtc_stop_stream", handleStopStream);
  targetSocket.off("connect", handleSocketConnect);
  targetSocket.off("disconnect", handleSocketDisconnect);
}

function addSocketListeners(targetSocket) {
  if (!targetSocket) return;
  removeSocketListeners(targetSocket);
  targetSocket.on("webrtc_request_stream", handleStreamRequest);
  targetSocket.on("webrtc_answer", handleAnswer);
  targetSocket.on("webrtc_ice_candidate", handleIceCandidate);
  targetSocket.on("webrtc_stop_stream", handleStopStream);
  targetSocket.on("connect", handleSocketConnect);
  targetSocket.on("disconnect", handleSocketDisconnect);
}

export async function startCandidateWebRTC(options = {}) {
  const nextSocket = options.socket;
  const nextExamId = options.examid;
  const nextCandidateId = options.candidateid;
  if (!nextSocket || !nextExamId || !nextCandidateId) return null;

  const nextIdentity = {
    examid: nextExamId,
    assessmentid: options.assessmentid,
    candidateid: nextCandidateId,
  };

  const identityChanged =
    !identity ||
    String(identity.examid) !== String(nextIdentity.examid) ||
    String(identity.candidateid) !== String(nextIdentity.candidateid);

  if (socket && socket !== nextSocket) removeSocketListeners(socket);

  socket = nextSocket;
  identity = nextIdentity;
  addSocketListeners(socket);

  if (identityChanged) {
    for (const key of [...peers.keys()]) closePeer(key, false);
  }

  try {
    mediaStream = await ensureCameraStream();
    if (!socket || socket !== nextSocket || !identity) return mediaStream;
    rtcLog("started/rebound", {
      socketId: socket?.id || null,
      connected: Boolean(socket?.connected),
      identity,
      camera: getCameraSnapshot(mediaStream),
    });
    startCameraReadyAnnouncements();
    return mediaStream;
  } catch (error) {
    rtcLogError("start/rebind failed", error);
    throw error;
  }
}

export function stopCandidateWebRTC() {
  stopCameraReadyAnnouncements();
  for (const key of [...peers.keys()]) closePeer(key, false);
  removeSocketListeners(socket);
  stopCameraStream();
  socket = null;
  identity = null;
  mediaStream = null;
  pendingIce.clear();
}
