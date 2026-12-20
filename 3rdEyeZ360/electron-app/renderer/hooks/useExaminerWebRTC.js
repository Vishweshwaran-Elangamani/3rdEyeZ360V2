import { useCallback, useEffect, useRef, useState } from "react";
import { hasLiveVideoTrack, processExaminerOffer } from "../services/media/examinerWebRTCHelpers";

const RETRY_DELAY_MS = 1500;
const REQUEST_TIMEOUT_MS = 8000;

export default function useExaminerWebRTC(socket, examid, examinerid) {
  const peersRef = useRef(new Map());
  const pendingIceRef = useRef(new Map());
  const assessmentIdsRef = useRef(new Map());
  const requestTimersRef = useRef(new Map());
  const retryTimersRef = useRef(new Map());
  const requestStreamRef = useRef(null);

  const [streams, setStreams] = useState({});
  const [states, setStates] = useState({});
  const streamsRef = useRef({});
  const statesRef = useRef({});

  useEffect(() => {
    streamsRef.current = streams;
  }, [streams]);

  useEffect(() => {
    statesRef.current = states;
  }, [states]);

  const clearRequestTimer = useCallback((key) => {
    const timer = requestTimersRef.current.get(key);
    if (timer) window.clearTimeout(timer);
    requestTimersRef.current.delete(key);
  }, []);

  const clearRetryTimer = useCallback((key) => {
    const timer = retryTimersRef.current.get(key);
    if (timer) window.clearTimeout(timer);
    retryTimersRef.current.delete(key);
  }, []);

  const disposePeer = useCallback(
    (candidateId, options = {}) => {
      const { notify = false, removeStream = true, nextState = "closed" } = options;
      if (!candidateId) return;

      const key = String(candidateId);
      const peer = peersRef.current.get(key);

      clearRequestTimer(key);
      clearRetryTimer(key);

      if (peer) {
        try {
          peer.ontrack = null;
          peer.onicecandidate = null;
          peer.onconnectionstatechange = null;
          peer.oniceconnectionstatechange = null;
          peer.close();
        } catch (error) {
          console.warn("Failed to close candidate peer connection", error);
        }
      }

      peersRef.current.delete(key);
      pendingIceRef.current.delete(key);

      if (removeStream) {
        setStreams((previous) => {
          if (!previous[key]) return previous;
          const next = { ...previous };
          delete next[key];
          return next;
        });
      }

      if (nextState) {
        setStates((previous) => ({ ...previous, [key]: nextState }));
      }

      if (notify && socket && examid) {
        socket.emit("webrtc_stop_stream", { examid, candidateid: candidateId, examinerid });
      }
    },
    [socket, examid, examinerid, clearRequestTimer, clearRetryTimer],
  );

  const closeCandidate = useCallback(
    (candidateId, notify = true) => {
      disposePeer(candidateId, { notify, removeStream: true, nextState: "closed" });
    },
    [disposePeer],
  );

  const scheduleRetry = useCallback(
    (candidateId, assessmentId) => {
      if (!candidateId || !socket || !examid) return;
      const key = String(candidateId);
      clearRetryTimer(key);

      const timer = window.setTimeout(() => {
        retryTimersRef.current.delete(key);
        requestStreamRef.current?.(candidateId, assessmentId, true);
      }, RETRY_DELAY_MS);
      retryTimersRef.current.set(key, timer);
    },
    [socket, examid, clearRetryTimer],
  );

  const requestStream = useCallback(
    (candidateId, assessmentId, force = false) => {
      if (!socket || !examid || !candidateId) return false;

      const key = String(candidateId);
      if (assessmentId) assessmentIdsRef.current.set(key, assessmentId);

      const peer = peersRef.current.get(key);
      const currentState = peer?.connectionState;
      const hasLiveVideo = hasLiveVideoTrack(streamsRef.current[key]);

      if (
        !force &&
        (hasLiveVideo ||
          ["new", "connecting", "connected"].includes(currentState) ||
          ["requesting", "connecting", "connected"].includes(statesRef.current[key]))
      ) {
        return false;
      }

      disposePeer(candidateId, {
        notify: false,
        removeStream: force || !hasLiveVideo,
        nextState: null,
      });

      setStates((previous) => ({ ...previous, [key]: "requesting" }));
      socket.emit("webrtc_request_stream", {
        examid,
        assessmentid: assessmentId || assessmentIdsRef.current.get(key),
        candidateid: candidateId,
        examinerid,
      });

      clearRequestTimer(key);
      const timeout = window.setTimeout(() => {
        requestTimersRef.current.delete(key);
        const latestState = peersRef.current.get(key)?.connectionState;
        if (latestState !== "connected") {
          setStates((previous) => ({ ...previous, [key]: "retrying" }));
          scheduleRetry(candidateId, assessmentId || assessmentIdsRef.current.get(key));
        }
      }, REQUEST_TIMEOUT_MS);
      requestTimersRef.current.set(key, timeout);
      return true;
    },
    [socket, examid, examinerid, disposePeer, clearRequestTimer, scheduleRetry],
  );

  useEffect(() => {
    requestStreamRef.current = requestStream;
  }, [requestStream]);

  useEffect(() => {
    if (!socket || !examid) return undefined;

    const peers = peersRef.current;
    const pendingIce = pendingIceRef.current;
    const assessmentIds = assessmentIdsRef.current;
    const requestTimers = requestTimersRef.current;
    const retryTimers = retryTimersRef.current;

    const handleOffer = (payload) =>
      void processExaminerOffer({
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
      });

    const handleIce = async (payload) => {
      const payloadExamId = payload?.examid ?? payload?.exam_id;
      if (
        payload?.target !== "examiner" ||
        String(payloadExamId) !== String(examid) ||
        !payload?.candidate
      ) {
        return;
      }

      const candidateId = payload?.candidateid ?? payload?.candidate_id;
      if (!candidateId) return;
      const key = String(candidateId);
      const peer = peers.get(key);

      if (!peer || peer.signalingState === "closed" || !peer.remoteDescription) {
        pendingIce.set(key, [...(pendingIce.get(key) || []), payload.candidate]);
        return;
      }

      try {
        await peer.addIceCandidate(payload.candidate);
      } catch (error) {
        console.warn("Failed to process examiner ICE candidate", error);
      }
    };

    const handleStatus = (payload) => {
      const payloadExamId = payload?.examid ?? payload?.exam_id;
      if (String(payloadExamId) !== String(examid)) return;
      const candidateId = payload?.candidateid ?? payload?.candidate_id;
      const assessmentId = payload?.assessmentid ?? payload?.assessment_id;
      if (!candidateId) return;

      const key = String(candidateId);
      if (assessmentId) assessmentIds.set(key, assessmentId);
      const nextStatus = payload?.status || "unknown";

      if (["failed", "closed"].includes(nextStatus)) {
        disposePeer(candidateId, { notify: false, removeStream: true, nextState: "retrying" });
        scheduleRetry(candidateId, assessmentId || assessmentIds.get(key));
        return;
      }
      if (nextStatus !== "disconnected") {
        setStates((previous) => ({ ...previous, [key]: nextStatus }));
      }
    };

    const handleCameraReady = (payload) => {
      const payloadExamId = payload?.examid ?? payload?.exam_id;
      if (String(payloadExamId) !== String(examid)) return;
      const candidateId = payload?.candidateid ?? payload?.candidate_id;
      const assessmentId = payload?.assessmentid ?? payload?.assessment_id;
      if (!candidateId) return;

      const key = String(candidateId);
      if (assessmentId) assessmentIds.set(key, assessmentId);
      const hasLiveVideo = hasLiveVideoTrack(streamsRef.current[key]);
      const state = statesRef.current[key];
      if (hasLiveVideo || ["requesting", "connecting", "connected", "completed"].includes(state)) {
        return;
      }

      window.setTimeout(() => {
        requestStreamRef.current?.(candidateId, assessmentId || assessmentIds.get(key), true);
      }, 150);
    };

    const handleSocketConnect = () => {
      window.setTimeout(() => {
        for (const [candidateId, assessmentId] of assessmentIds) {
          if (!hasLiveVideoTrack(streamsRef.current[candidateId])) {
            requestStreamRef.current?.(candidateId, assessmentId, true);
          }
        }
      }, 250);
    };

    const recoveryTimer = window.setInterval(() => {
      if (!socket.connected) return;
      for (const [candidateId, assessmentId] of assessmentIds) {
        const hasLiveVideo = hasLiveVideoTrack(streamsRef.current[candidateId]);
        const state = statesRef.current[candidateId];
        if (!hasLiveVideo && !["requesting", "connecting"].includes(state)) {
          requestStreamRef.current?.(candidateId, assessmentId, true);
        }
      }
    }, 3000);

    socket.on("webrtc_offer", handleOffer);
    socket.on("webrtc_ice_candidate", handleIce);
    socket.on("webrtc_camera_status", handleStatus);
    socket.on("webrtc_camera_ready", handleCameraReady);
    socket.on("connect", handleSocketConnect);

    return () => {
      socket.off("webrtc_offer", handleOffer);
      socket.off("webrtc_ice_candidate", handleIce);
      socket.off("webrtc_camera_status", handleStatus);
      socket.off("webrtc_camera_ready", handleCameraReady);
      socket.off("connect", handleSocketConnect);
      window.clearInterval(recoveryTimer);

      for (const timer of requestTimers.values()) window.clearTimeout(timer);
      for (const timer of retryTimers.values()) window.clearTimeout(timer);
      requestTimers.clear();
      retryTimers.clear();

      for (const candidateId of [...peers.keys()]) {
        disposePeer(candidateId, { notify: false, removeStream: true, nextState: null });
      }
      peers.clear();
      pendingIce.clear();
      assessmentIds.clear();
    };
  }, [socket, examid, examinerid, disposePeer, scheduleRetry, clearRequestTimer, clearRetryTimer]);

  return {
    streams,
    states,
    requestStream,
    closeCandidate,
  };
}
