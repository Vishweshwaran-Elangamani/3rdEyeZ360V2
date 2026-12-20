import { useEffect, useRef, useState } from "react";
import { useSocket } from "../../../hooks/useSocket";
import useAuthStore from "../../../store/authStore";
import {
  acquireNativeCallStream,
  attachRemoteTrack,
  restoreCandidateLiveTrack,
} from "./nativeCallMedia";

const RTC_CONFIG = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

export function useNativeInterviewCall({ assignmentId, role, selfRef, otherRef }) {
  const { accessToken } = useAuthStore();
  const socket = useSocket(accessToken);

  const [localVideo, setLocalVideo] = useState(true);
  const [localAudio, setLocalAudio] = useState(true);
  const [remoteVideoAllowed, setRemoteVideoAllowed] = useState(true);
  const [remoteAudioAllowed, setRemoteAudioAllowed] = useState(true);
  const [restricted, setRestricted] = useState({ video: false, audio: false });
  const [connected, setConnected] = useState("Connecting");
  const [error, setError] = useState("");

  const pcRef = useRef(null);
  const localRef = useRef(null);
  const pendingIceRef = useRef([]);
  const roleRef = useRef(role);
  const localFlagsRef = useRef({ video: true, audio: true });
  const restrictedRef = useRef(restricted);
  const lastJoinEmitAtRef = useRef(0);

  useEffect(() => {
    roleRef.current = role;
  }, [role]);

  useEffect(() => {
    localFlagsRef.current = { video: localVideo, audio: localAudio };
    restrictedRef.current = restricted;
    for (const track of localRef.current?.getTracks() || []) {
      track.enabled =
        Boolean(localFlagsRef.current[track.kind]) && !restrictedRef.current[track.kind];
    }
  }, [localVideo, localAudio, restricted]);

  useEffect(() => {
    if (!socket || !assignmentId) return undefined;
    let alive = true;
    const base = { assignment_id: assignmentId };

    const emit = (event, extra = {}) => {
      if (!socket.connected) return;
      if (event === "native_call_join") {
        lastJoinEmitAtRef.current = Date.now();
      }
      socket.emit(event, { ...base, ...extra });
    };

    const emitCandidateState = (videoVal, audioVal) => {
      if (roleRef.current !== "candidate" || !socket.connected) return;
      emit("native_call_state", { video: Boolean(videoVal), audio: Boolean(audioVal) });
    };

    const applyTrackFlags = () => {
      for (const track of localRef.current?.getTracks() || []) {
        track.enabled =
          Boolean(localFlagsRef.current[track.kind]) && !restrictedRef.current[track.kind];
      }
    };

    const openPeer = () => {
      pcRef.current?.close();
      const peer = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = peer;
      for (const track of localRef.current?.getTracks() || []) {
        peer.addTrack(track, localRef.current);
      }
      peer.ontrack = (event) => {
        attachRemoteTrack(otherRef.current, event);
        setConnected("Connected");
      };
      peer.onicecandidate = (event) => {
        if (event.candidate) {
          emit("native_call_ice", { candidate: event.candidate.toJSON() });
        }
      };
      peer.onconnectionstatechange = () => {
        setConnected(peer.connectionState);
        if (peer.connectionState === "connected" && roleRef.current === "candidate") {
          emitCandidateState(
            localFlagsRef.current.video && !restrictedRef.current.video,
            localFlagsRef.current.audio && !restrictedRef.current.audio,
          );
        }
        if (peer.connectionState === "failed") peer.restartIce();
      };
      return peer;
    };

    const flushPendingIce = async () => {
      const peer = pcRef.current;
      if (!peer?.remoteDescription) return;
      for (const ice of pendingIceRef.current.splice(0)) {
        try {
          await peer.addIceCandidate(ice);
        } catch (iceError) {
          console.warn("[NATIVE INTERVIEW] Failed to add ICE candidate:", iceError);
        }
      }
    };

    let lastOfferAt = 0;
    const needsOffer = () => {
      const peer = pcRef.current;
      if (!peer) return true;
      if (["failed", "closed", "disconnected"].includes(peer.connectionState)) return true;
      return !peer.remoteDescription && peer.connectionState !== "connected";
    };

    const sendOffer = async () => {
      if (!localRef.current || !socket.connected || role !== "candidate") return;
      const nowMs = Date.now();
      if (nowMs - lastOfferAt < 1200) return;
      lastOfferAt = nowMs;
      try {
        pendingIceRef.current = [];
        const peer = openPeer();
        await peer.setLocalDescription(await peer.createOffer());
        emit("native_call_offer", { description: peer.localDescription.toJSON() });
      } catch (offerError) {
        setError(offerError.message);
      }
    };

    const onReady = (data) => {
      if (role !== "candidate") return;
      if (data?.assignment_id && String(data.assignment_id) !== String(assignmentId)) return;
      emitCandidateState(
        localFlagsRef.current.video && !restrictedRef.current.video,
        localFlagsRef.current.audio && !restrictedRef.current.audio,
      );
      if (needsOffer()) void sendOffer();
    };

    const onOffer = async (data) => {
      if (data.assignment_id !== assignmentId || role !== "interviewer") return;
      try {
        const peer = openPeer();
        await peer.setRemoteDescription(data.description);
        await peer.setLocalDescription(await peer.createAnswer());
        emit("native_call_answer", { description: peer.localDescription.toJSON() });
        await flushPendingIce();
      } catch (offerError) {
        setError(offerError.message);
      }
    };

    const onAnswer = async (data) => {
      if (data.assignment_id !== assignmentId || role !== "candidate" || !pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(data.description);
        await flushPendingIce();
      } catch (answerError) {
        setError(answerError.message);
      }
    };

    const onIce = async (data) => {
      if (data.assignment_id !== assignmentId || !data.candidate) return;
      if (!pcRef.current?.remoteDescription) {
        pendingIceRef.current.push(data.candidate);
        return;
      }
      try {
        await pcRef.current.addIceCandidate(data.candidate);
      } catch (iceError) {
        console.warn("[NATIVE INTERVIEW] ICE candidate error:", iceError);
      }
    };

    const onControl = async (data) => {
      if (data.assignment_id !== assignmentId || role !== "candidate") return;
      const media = data.media;
      if (media !== "video" && media !== "audio") return;
      const enabled = Boolean(data.enabled);
      const wasRestricted = Boolean(restrictedRef.current[media]);
      const isJoinReplay =
        Boolean(data.replayed || data.sync) ||
        Date.now() - lastJoinEmitAtRef.current < 1500;

      // Ignore replayed "enabled: true" state on room join/reconnect when not restricted,
      // so the candidate's own manual mute or camera-off toggle is never reversed.
      if (enabled && !wasRestricted && isJoinReplay) return;

      const nextRestricted = { ...restrictedRef.current, [media]: !enabled };
      const nextLocal = {
        ...localFlagsRef.current,
        ...(enabled ? { [media]: true } : {}),
      };
      restrictedRef.current = nextRestricted;
      localFlagsRef.current = nextLocal;

      setRestricted(nextRestricted);
      if (enabled) {
        if (media === "video") setLocalVideo(true);
        if (media === "audio") setLocalAudio(true);
        await restoreCandidateLiveTrack({
          kind: media,
          localStream: localRef.current,
          selfVideo: selfRef.current,
          peerConnection: pcRef.current,
        });
      }

      applyTrackFlags();
      emitCandidateState(
        nextLocal.video && !nextRestricted.video,
        nextLocal.audio && !nextRestricted.audio,
      );
    };

    const onState = (data) => {
      if (data.assignment_id !== assignmentId || role !== "interviewer") return;
      setRemoteVideoAllowed(data.video !== false);
      setRemoteAudioAllowed(data.audio !== false);
    };

    const onConnect = () => {
      emit("native_call_join");
      if (role === "interviewer") {
        emit("native_call_ready");
      } else {
        emitCandidateState(
          localFlagsRef.current.video && !restrictedRef.current.video,
          localFlagsRef.current.audio && !restrictedRef.current.audio,
        );
        void sendOffer();
      }
    };

    socket.on("native_call_ready", onReady);
    socket.on("native_call_offer", onOffer);
    socket.on("native_call_answer", onAnswer);
    socket.on("native_call_ice", onIce);
    socket.on("native_call_control", onControl);
    socket.on("native_call_state", onState);
    socket.on("connect", onConnect);

    const startCall = async () => {
      try {
        const { stream, warning } = await acquireNativeCallStream(role);
        if (!alive) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (warning) setError(warning);
        localRef.current = stream;
        if (selfRef.current) {
          selfRef.current.srcObject = stream;
          selfRef.current.play().catch((playError) => {
            console.warn("[NATIVE INTERVIEW] Local preview play prevented:", playError);
          });
        }
        applyTrackFlags();
        emit("native_call_join");
        if (role === "interviewer") {
          emit("native_call_ready");
        } else {
          emitCandidateState(
            localFlagsRef.current.video && !restrictedRef.current.video,
            localFlagsRef.current.audio && !restrictedRef.current.audio,
          );
          if (!pcRef.current) void sendOffer();
        }
      } catch (mediaError) {
        setError(`Camera/microphone permission: ${mediaError.message}`);
      }
    };

    void startCall();
    const timer = window.setInterval(() => {
      if (!socket.connected) return;
      if (role === "interviewer") {
        if (!pcRef.current || pcRef.current.connectionState !== "connected") {
          emit("native_call_join");
          emit("native_call_ready");
        }
      } else if (needsOffer()) {
        emit("native_call_join");
        void sendOffer();
      }
    }, 3000);

    return () => {
      alive = false;
      window.clearInterval(timer);
      socket.off("native_call_ready", onReady);
      socket.off("native_call_offer", onOffer);
      socket.off("native_call_answer", onAnswer);
      socket.off("native_call_ice", onIce);
      socket.off("native_call_control", onControl);
      socket.off("native_call_state", onState);
      socket.off("connect", onConnect);
      pcRef.current?.close();
      pcRef.current = null;
      localRef.current?.getTracks().forEach((t) => t.stop());
      localRef.current = null;
    };
  }, [socket, assignmentId, role, selfRef, otherRef]);

  useEffect(() => {
    if (role === "candidate" && socket?.connected) {
      socket.emit("native_call_state", {
        assignment_id: assignmentId,
        video: localVideo && !restricted.video,
        audio: localAudio && !restricted.audio,
      });
    }
  }, [socket, role, assignmentId, localVideo, localAudio, restricted]);

  const toggleMedia = (kind) => {
    if (kind === "video") setLocalVideo((v) => !v);
    else setLocalAudio((a) => !a);
  };

  const restrictCandidate = (kind, enabled) => {
    if (socket?.connected) {
      socket.emit("native_call_control", {
        assignment_id: assignmentId,
        media: kind,
        enabled,
      });
    }
    if (kind === "video") setRemoteVideoAllowed(enabled);
    else setRemoteAudioAllowed(enabled);
  };

  return {
    connected,
    error,
    localVideo,
    localAudio,
    remoteVideoAllowed,
    remoteAudioAllowed,
    restricted,
    toggleMedia,
    restrictCandidate,
  };
}
