export const EXAMINER_RTC_CONFIG = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export function hasLiveVideoTrack(stream) {
  return Boolean(stream?.getVideoTracks?.().some((track) => track.readyState === "live"));
}

export async function processExaminerOffer({
  payload,
  socket,
  examid,
  examinerid,
  peers,
  pendingIce,
  assessmentIds,
  clearRequestTimer,
  clearRetryTimer,
  disposePeer,
  scheduleRetry,
  setStreams,
  setStates,
}) {
  const payloadExamId = payload?.examid ?? payload?.exam_id;
  if (String(payloadExamId) !== String(examid) || !payload?.offer) return;

  const candidateId = payload?.candidateid ?? payload?.candidate_id;
  const assessmentId = payload?.assessmentid ?? payload?.assessment_id;
  if (!candidateId) return;

  const key = String(candidateId);
  if (assessmentId) assessmentIds.set(key, assessmentId);

  try {
    clearRequestTimer(key);
    clearRetryTimer(key);
    disposePeer(candidateId, { notify: false, removeStream: false, nextState: null });

    const peer = new RTCPeerConnection(EXAMINER_RTC_CONFIG);
    peers.set(key, peer);
    setStates((previous) => ({ ...previous, [key]: "connecting" }));

    peer.ontrack = (event) => {
      if (peers.get(key) !== peer) return;
      const incomingStream = event.streams?.[0] || new MediaStream([event.track]);

      setStreams((previous) => ({ ...previous, [key]: incomingStream }));
      setStates((previous) => ({ ...previous, [key]: "connected" }));

      for (const track of incomingStream.getVideoTracks()) {
        track.onunmute = () => {
          if (peers.get(key) === peer) {
            setStates((previous) => ({ ...previous, [key]: "connected" }));
          }
        };
        track.onended = () => {
          if (peers.get(key) === peer) {
            disposePeer(candidateId, { notify: false, removeStream: true, nextState: "retrying" });
            scheduleRetry(candidateId, assessmentId || assessmentIds.get(key));
          }
        };
      }
    };

    peer.onicecandidate = (event) => {
      if (!event.candidate || peers.get(key) !== peer) return;
      socket.emit("webrtc_ice_candidate", {
        examid,
        assessmentid: assessmentId || assessmentIds.get(key),
        candidateid: candidateId,
        examinerid,
        target: "candidate",
        candidate: event.candidate.toJSON(),
      });
    };

    peer.onconnectionstatechange = () => {
      if (peers.get(key) !== peer) return;
      const connectionState = peer.connectionState;
      if (connectionState === "connected") {
        clearRequestTimer(key);
        clearRetryTimer(key);
        setStates((previous) => ({ ...previous, [key]: "connected" }));
        return;
      }
      if (connectionState === "failed" || connectionState === "closed") {
        disposePeer(candidateId, { notify: false, removeStream: true, nextState: "retrying" });
        scheduleRetry(candidateId, assessmentId || assessmentIds.get(key));
        return;
      }
      if (connectionState !== "disconnected") {
        setStates((previous) => ({ ...previous, [key]: connectionState }));
      }
    };

    peer.oniceconnectionstatechange = () => {
      if (peers.get(key) !== peer) return;
      if (["connected", "completed"].includes(peer.iceConnectionState)) {
        clearRequestTimer(key);
        clearRetryTimer(key);
        setStates((previous) => ({ ...previous, [key]: "connected" }));
      }
    };

    await peer.setRemoteDescription(payload.offer);
    await peer.setLocalDescription(await peer.createAnswer());

    socket.emit("webrtc_answer", {
      examid,
      assessmentid: assessmentId || assessmentIds.get(key),
      candidateid: candidateId,
      examinerid,
      answer: peer.localDescription.toJSON(),
    });

    for (const candidate of pendingIce.get(key) || []) {
      await peer.addIceCandidate(candidate);
    }
    pendingIce.delete(key);
  } catch (error) {
    console.warn("Failed to process candidate WebRTC offer", error);
    disposePeer(candidateId, { notify: false, removeStream: true, nextState: "retrying" });
    scheduleRetry(candidateId, assessmentId || assessmentIds.get(key));
  }
}
