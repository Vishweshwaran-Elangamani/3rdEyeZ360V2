import { useCallback, useEffect, useRef, useState } from "react";
 
const rtcConfig = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};
 
export default function useInterviewWebRTC(socket, assignmentId, interviewerId) {
  const peerRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [status, setStatus] = useState("waiting");
 
  const closePeer = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.ontrack = null;
      peerRef.current.onicecandidate = null;
      peerRef.current.onconnectionstatechange = null;
      peerRef.current.close();
      peerRef.current = null;
    }
    setStream(null);
    setStatus("closed");
  }, []);
 
  const requestStream = useCallback(() => {
    if (!socket?.connected || !assignmentId) return false;
 
    socket.emit("interview_webrtc_request", {
      assignment_id: assignmentId,
      interviewer_id: interviewerId,
    });
 
    setStatus("requesting");
    return true;
  }, [socket, assignmentId, interviewerId]);
 
  useEffect(() => {
    if (!socket || !assignmentId) return;
 
    const identity = { assignment_id: assignmentId };
 
    const join = () => socket.emit("join_interview", identity);
 
    const handleOffer = async (payload = {}) => {
      if (String(payload.assignment_id) !== String(assignmentId)) return;
      if (!payload.offer) return;
 
      closePeer();
 
      try {
        const peer = new RTCPeerConnection(rtcConfig);
        peerRef.current = peer;
 
        peer.ontrack = (event) => {
          if (peerRef.current !== peer) return;
          const incoming = event.streams?.[0];
          if (incoming) {
            setStream(incoming);
            setStatus("connected");
          }
        };
 
        peer.onicecandidate = (event) => {
          if (event.candidate && peerRef.current === peer) {
            socket.emit("interview_webrtc_ice", {
              ...identity,
              candidate: event.candidate.toJSON(),
            });
          }
        };
 
        peer.onconnectionstatechange = () => {
          if (peerRef.current !== peer) return;
          setStatus(peer.connectionState);
          if (peer.connectionState === "failed" ||
              peer.connectionState === "closed") {
            setStream(null);
          }
        };
 
        await peer.setRemoteDescription(payload.offer);
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
 
        socket.emit("interview_webrtc_answer", {
          ...identity,
          answer: peer.localDescription.toJSON(),
        });
      } catch (error) {
        console.error("[Interview WebRTC] Offer failed:", error);
        setStatus("error");
      }
    };
 
    const handleIce = async (payload = {}) => {
      if (String(payload.assignment_id) !== String(assignmentId)) return;
      if (!payload.candidate || !peerRef.current?.remoteDescription) return;
 
      try {
        await peerRef.current.addIceCandidate(payload.candidate);
      } catch (error) {
        console.error("[Interview WebRTC] ICE failed:", error);
      }
    };
 
    join();
    socket.on("connect", join);
    socket.on("interview_webrtc_offer", handleOffer);
    socket.on("interview_webrtc_ice", handleIce);
 
    return () => {
      socket.off("connect", join);
      socket.off("interview_webrtc_offer", handleOffer);
      socket.off("interview_webrtc_ice", handleIce);
      closePeer();
    };
  }, [socket, assignmentId, closePeer]);
 
  return { stream, status, requestStream, closePeer };
}
