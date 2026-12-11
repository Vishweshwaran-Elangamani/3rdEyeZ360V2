import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { getSocket } from "../../hooks/useSocket";
import useAuthStore from"../../store/authStore";

const API = "http://localhost:3000";

export default function InterviewLiveMonitor({ assignmentId }) {
  const { accessToken } = useAuthStore();
  const videoRef = useRef(null);
  const peerRef = useRef(null);
  const pendingIceRef = useRef([]);
  const [status,setStatus] = useState("Joining interview room...");
  const [cameraReady,setCameraReady] = useState(false);
  const [violations,setViolations] = useState([]);
  const [error,setError] = useState("");
  const [controlBusy,setControlBusy] = useState(false);

  useEffect(() => {
    let disposed = false;
    let socket = getSocket();
    let retryTimer = null;
    const headers = {Authorization:`Bearer ${accessToken}`};
    const closePeer = () => {
      if (peerRef.current) {
        peerRef.current.ontrack = null;
        peerRef.current.close();
        peerRef.current = null;
      }
      pendingIceRef.current = [];
      if (videoRef.current) videoRef.current.srcObject = null;
    };
    const joinAndRequest = () => {
      if (!socket || disposed || !socket.connected) return;
      socket.emit("join_interview",{assignment_id:assignmentId});
      socket.emit("interview_webrtc_request",{assignment_id:assignmentId});
      setStatus("Requesting candidate camera stream...");
    };
    const onReady = data => {
      if (data?.assignment_id !== assignmentId) return;
      const ready = data.status === "ready";
      setCameraReady(ready);
      setStatus(ready ? "Candidate camera and microphone are ready." : "Candidate camera is not ready.");
    };
    const onOffer = async data => {
      if (data?.assignment_id !== assignmentId || !data.offer) return;
      try {
        closePeer();
        const pc = new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
        peerRef.current = pc;
        pc.ontrack = event => {
          if (videoRef.current && event.streams?.[0]) videoRef.current.srcObject = event.streams[0];
          setStatus("Live candidate stream connected.");
        };
        pc.onicecandidate = event => {
          if (event.candidate) socket.emit("interview_webrtc_ice",{assignment_id:assignmentId,candidate:event.candidate.toJSON()});
        };
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === "connected") setStatus("Live candidate stream connected.");
          else if (["failed","disconnected"].includes(pc.connectionState)) setStatus("Video connection interrupted. Requesting a new stream...");
        };
        await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
        for (const candidate of pendingIceRef.current) await pc.addIceCandidate(candidate);
        pendingIceRef.current = [];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("interview_webrtc_answer",{assignment_id:assignmentId,answer:pc.localDescription.toJSON()});
        setStatus("Negotiating live candidate stream...");
      } catch(e) { setError(e.message || "Unable to establish live video."); }
    };
    const onIce = async data => {
      if (data?.assignment_id !== assignmentId || !data.candidate) return;
      const candidate = new RTCIceCandidate(data.candidate);
      if (peerRef.current?.remoteDescription) {
        try { await peerRef.current.addIceCandidate(candidate); } catch(_) {}
      } else pendingIceRef.current.push(candidate);
    };
    const onViolation = data => {
      if (data?.assignment_id !== assignmentId || !data.violation) return;
      setViolations(current => [data.violation,...current].slice(0,100));
    };
    const loadHistory = async () => {
      try {
        const response = await axios.get(`${API}/api/interviews/assignments/${assignmentId}/monitor`,{headers});
        const list = response.data?.assignment?.interview_violations;
        if (Array.isArray(list)) setViolations(list.slice().reverse());
      } catch(e) { setError(e.response?.data?.detail || "Could not load interview monitoring history."); }
    };
    if (!socket) {
      setError("Application socket is unavailable. Reload the interviewer dashboard.");
    } else {
      socket.on("interview_camera_ready",onReady);
      socket.on("interview_webrtc_offer",onOffer);
      socket.on("interview_webrtc_ice",onIce);
      socket.on("interview_violation_alert",onViolation);
      if (socket.connected) joinAndRequest();
      else socket.once("connect",joinAndRequest);
      retryTimer = window.setInterval(() => {
        if (!disposed && socket.connected && peerRef.current?.connectionState !== "connected") {
          socket.emit("interview_webrtc_request",{assignment_id:assignmentId});
        }
      },7000);
    }
    loadHistory();
    return () => {
      disposed = true;
      if (retryTimer) clearInterval(retryTimer);
      if (socket) {
        socket.off("connect",joinAndRequest);
        socket.off("interview_camera_ready",onReady);
        socket.off("interview_webrtc_offer",onOffer);
        socket.off("interview_webrtc_ice",onIce);
        socket.off("interview_violation_alert",onViolation);
      }
      closePeer();
    };
  },[assignmentId,accessToken]);

  const sendControl = async action => {
    const socket = getSocket();
    if (!socket?.connected) { setError("Socket is disconnected; control command was not sent."); return; }
    setControlBusy(true);
    socket.emit("interview_control",{assignment_id:assignmentId,action});
    setStatus(action==="pause"?"Pause command sent.":action==="resume"?"Resume command sent.":"Termination command sent.");
    window.setTimeout(()=>setControlBusy(false),500);
  };

  return <div style={{marginTop:18,padding:16,background:"#202a43",borderRadius:12}}>
    <h3 style={{marginTop:0}}>Live interview monitoring</h3>
    <video ref={videoRef} autoPlay playsInline style={{width:"100%",maxHeight:390,aspectRatio:"16/9",objectFit:"contain",background:"#050b16",borderRadius:10}} />
    <p style={{color:cameraReady?"#5ee0b0":"#ffd27a"}}>{status}</p>
    <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
      <button disabled={controlBusy} onClick={()=>sendControl("pause")}>Pause interview</button>
      <button disabled={controlBusy} onClick={()=>sendControl("resume")}>Resume interview</button>
      <button disabled={controlBusy} onClick={()=>{if(window.confirm("End this interview?"))sendControl("terminate");}}>Terminate interview</button>
    </div>
    <h4 style={{marginBottom:8}}>Interview violations ({violations.length})</h4>
    {!violations.length && <p style={{color:"#aab8d0"}}>No interview violations recorded.</p>}
    <div style={{display:"grid",gap:10}}>
      {violations.map((v,index)=><article key={v.violation_id||`${v.timestamp}-${index}`} style={{padding:12,border:"1px solid #465675",borderRadius:10,background:"#17233a"}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
          <b style={{color:"#ffd27a"}}>{String(v.type||"INTERVIEW_EVENT").replaceAll("_"," ")}</b>
          <small style={{color:"#aab8d0"}}>{v.timestamp?new Date(v.timestamp).toLocaleString():""}</small>
        </div>
        <p style={{margin:"7px 0",color:"#e5ebf8"}}>{v.message||"Interview monitoring event"}</p>
      </article>)}
    </div>
    <p style={{color:"#aab8d0",fontSize:12,marginTop:14}}>
      Active interview checks include window/tab focus, fullscreen exit, camera/microphone track loss and reference-face validation. Existing exam gaze, head-pose and phone detectors are not invoked because their current pipeline requires exam/assessment identifiers; this patch does not fabricate those identifiers.
    </p>
    {error && <p style={{color:"#ffb6c2"}}>{error}</p>}
  </div>;
}
