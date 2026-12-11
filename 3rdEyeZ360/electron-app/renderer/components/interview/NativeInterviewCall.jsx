import React, {useEffect,useRef,useState} from "react";
import {useSocket} from "../../hooks/useSocket";
import useAuthStore from "../../store/authStore";
import {getCameraStream} from "../../services/cameraStream";

// Interview media is independent from the existing monitoring WebRTC peer.
const RTC={iceServers:[{urls:"stun:stun.l.google.com:19302"}]};
export default function NativeInterviewCall({assignmentId,role,paused=false}) {
 const {accessToken}=useAuthStore();const socket=useSocket(accessToken);
 const [localVideo,setLocalVideo]=useState(true),[localAudio,setLocalAudio]=useState(true);
 const [remoteVideoAllowed,setRemoteVideoAllowed]=useState(true),[remoteAudioAllowed,setRemoteAudioAllowed]=useState(true);
 const [restricted,setRestricted]=useState({video:false,audio:false});
 const [connected,setConnected]=useState("Connecting"),[error,setError]=useState("");
 const self=useRef(null),other=useRef(null),pc=useRef(null),local=useRef(null),pending=useRef([]);
 const roleRef=useRef(role);roleRef.current=role;
 const localRef=useRef({video:true,audio:true});localRef.current={video:localVideo,audio:localAudio};
 const restrictedRef=useRef(restricted);restrictedRef.current=restricted;
 const makeTracks=()=>{for(const track of local.current?.getTracks()||[])track.enabled=localRef.current[track.kind]&&!restrictedRef.current[track.kind]};
 useEffect(makeTracks,[localVideo,localAudio,restricted]);
 useEffect(()=>{
  if(!socket||!assignmentId)return;
  let alive=true;let timer;
  const base={assignment_id:assignmentId};
  const emit=(event,extra={})=>{if(socket.connected)socket.emit(event,{...base,...extra})};
  const apply=()=>{for(const t of local.current?.getTracks()||[])t.enabled=localRef.current[t.kind]&&!restrictedRef.current[t.kind]};
  const openPeer=()=>{
   pc.current?.close();
   const peer=new RTCPeerConnection(RTC);pc.current=peer;
   for(const track of local.current?.getTracks()||[])peer.addTrack(track,local.current);
   peer.ontrack=e=>{if(other.current){other.current.srcObject=e.streams[0];other.current.play().catch(()=>{})}setConnected("Connected")};
   peer.onicecandidate=e=>{if(e.candidate)emit("native_call_ice",{candidate:e.candidate.toJSON()})};
   peer.onconnectionstatechange=()=>{setConnected(peer.connectionState);if(peer.connectionState==="failed")peer.restartIce()};
   return peer;
  };
  const flush=async()=>{const p=pc.current;if(!p?.remoteDescription)return;for(const ice of pending.current.splice(0))try{await p.addIceCandidate(ice)}catch(e){console.warn(e)}};
  const offer=async()=>{if(!local.current||!socket.connected||role!=="candidate")return;try{const p=openPeer();await p.setLocalDescription(await p.createOffer());emit("native_call_offer",{description:p.localDescription.toJSON()})}catch(e){setError(e.message)}};
  const onReady=()=>{if(role==="candidate"&&(!pc.current||["failed","closed"].includes(pc.current.connectionState)))void offer()};
  const onOffer=async data=>{if(data.assignment_id!==assignmentId||role!=="interviewer")return;try{const p=openPeer();await p.setRemoteDescription(data.description);await p.setLocalDescription(await p.createAnswer());emit("native_call_answer",{description:p.localDescription.toJSON()});await flush()}catch(e){setError(e.message)}};
  const onAnswer=async data=>{if(data.assignment_id!==assignmentId||role!=="candidate"||!pc.current)return;try{await pc.current.setRemoteDescription(data.description);await flush()}catch(e){setError(e.message)}};
  const onIce=async data=>{if(data.assignment_id!==assignmentId||!data.candidate)return;if(!pc.current?.remoteDescription){pending.current.push(data.candidate);return}try{await pc.current.addIceCandidate(data.candidate)}catch(e){console.warn(e)}};
  const onControl=data=>{if(data.assignment_id!==assignmentId||role!=="candidate")return;setRestricted(prev=>({...prev,[data.media]:!data.enabled}))};
  const onState=data=>{if(data.assignment_id!==assignmentId||role!=="interviewer")return;setRemoteVideoAllowed(data.video!==false);setRemoteAudioAllowed(data.audio!==false)};
  const onConnect=()=>{emit("native_call_join");if(role==="interviewer")emit("native_call_ready");else void offer()};
  socket.on("native_call_ready",onReady);socket.on("native_call_offer",onOffer);socket.on("native_call_answer",onAnswer);socket.on("native_call_ice",onIce);socket.on("native_call_control",onControl);socket.on("native_call_state",onState);socket.on("connect",onConnect);
  const start=async()=>{try{
   let stream;
    if (role === "candidate") {
   // Reuse monitoring media without reopening the physical devices.
   // Only cloned tracks belong to this interview component.
   const monitoring = await getCameraStream();

   const videoTrack = monitoring
     .getVideoTracks()
     .find(track => track.readyState === "live")
     ?.clone();

   const audioTrack = monitoring
     .getAudioTracks()
     .find(track => track.readyState === "live")
     ?.clone();

   stream = new MediaStream(
     [videoTrack, audioTrack].filter(Boolean)
   );

   if (!stream.getTracks().length) {
     throw new Error("Monitoring camera and microphone are unavailable.");
   }

 } else {
   // Interviewer media devices are acquired independently.
   // Failure of one device must not prevent the other from working.
   const tracks = [];

   try {
     const camera = await navigator.mediaDevices.getUserMedia({
       video: true,
       audio: false
     });

     tracks.push(...camera.getVideoTracks());
   } catch (cameraError) {
     console.warn(
       "[NATIVE INTERVIEW] Interviewer camera unavailable",
       cameraError
     );
   }

   try {
     const microphone = await navigator.mediaDevices.getUserMedia({
       video: false,
       audio: {
         echoCancellation: true,
         noiseSuppression: true,
         autoGainControl: true
       }
     });

     tracks.push(...microphone.getAudioTracks());
   } catch (microphoneError) {
     console.warn(
       "[NATIVE INTERVIEW] Interviewer microphone unavailable",
       microphoneError
     );
   }

   stream = new MediaStream(tracks);

   if (!tracks.length) {
     throw new Error(
       "Neither camera nor microphone could be opened. Check device permissions."
     );
   }
 }
   if(!alive){stream.getTracks().forEach(t=>t.stop());return}local.current=stream;
   if(self.current){self.current.srcObject=stream;self.current.play().catch(()=>{})}apply();
   emit("native_call_join");if(role==="interviewer")emit("native_call_ready");else if(!pc.current)void offer();
  }catch(e){setError(`Camera/microphone permission: ${e.message}`)}};
  void start();timer=setInterval(()=>{if(socket.connected){emit("native_call_join");if(role==="interviewer")emit("native_call_ready");else if(!pc.current||["failed","closed"].includes(pc.current.connectionState))void offer()}},5000);
  return()=>{alive=false;clearInterval(timer);socket.off("native_call_ready",onReady);socket.off("native_call_offer",onOffer);socket.off("native_call_answer",onAnswer);socket.off("native_call_ice",onIce);socket.off("native_call_control",onControl);socket.off("native_call_state",onState);socket.off("connect",onConnect);pc.current?.close();pc.current=null;local.current?.getTracks().forEach(t=>t.stop());local.current=null};
 },[socket,assignmentId,role]);
 const toggle=(kind)=>{if(kind==="video")setLocalVideo(v=>!v);else setLocalAudio(v=>!v)};
 const restrict=(kind,enabled)=>{if(socket?.connected)socket.emit("native_call_control",{assignment_id:assignmentId,media:kind,enabled});if(kind==="video")setRemoteVideoAllowed(enabled);else setRemoteAudioAllowed(enabled)};
 useEffect(()=>{if(role==="candidate"&&socket?.connected)socket.emit("native_call_state",{assignment_id:assignmentId,video:localVideo&&!restricted.video,audio:localAudio&&!restricted.audio})},[socket,role,assignmentId,localVideo,localAudio,restricted]);
 const button={border:"1px solid #4b5675",borderRadius:25,background:"#222b46",color:"white",padding:"11px 16px",cursor:"pointer",fontWeight:700};
 return <section style={{background:"#101626",color:"#fff",borderRadius:14,padding:16,height:"100%",boxSizing:"border-box",display:"flex",flexDirection:"column",gap:12}}>
 <div style={{display:"flex",justifyContent:"space-between",gap:10}}><b>3rdEyeZ360 Live Interview</b><span aria-live="polite">{connected}</span></div>
 <div style={{position:"relative",flex:1,minHeight:220,background:"#030712",borderRadius:12,overflow:"hidden"}}>
 <video ref={other} autoPlay playsInline style={{width:"100%",height:"100%",objectFit:"contain"}}/>
 {paused&&<div style={{position:"absolute",inset:0,background:"#111827ee",display:"grid",placeItems:"center",textAlign:"center",fontSize:22,zIndex:3}}>Interview Paused<br/>Waiting for the interviewer to resume</div>}
 <div style={{position:"absolute",bottom:12,right:12,width:180,height:110,background:"#1f2937",border:"2px solid #5b6a8b",borderRadius:10,overflow:"hidden"}}><video ref={self} muted autoPlay playsInline style={{width:"100%",height:"100%",objectFit:"cover"}}/></div>
 </div>
 <div style={{display:"flex",gap:8,flexWrap:"wrap",justifyContent:"center"}}>
 <button type="button" style={button} disabled={restricted.video} onClick={()=>toggle("video")}>{restricted.video?"Camera disabled by interviewer":localVideo?"Turn camera off":"Turn camera on"}</button>
 <button type="button" style={button} disabled={restricted.audio} onClick={()=>toggle("audio")}>{restricted.audio?"Muted by interviewer":localAudio?"Mute microphone":"Unmute microphone"}</button>
 {role==="interviewer"&&<><button type="button" style={button} onClick={()=>restrict("video",!remoteVideoAllowed)}>{remoteVideoAllowed?"Disable candidate video":"Allow candidate video"}</button><button type="button" style={button} onClick={()=>restrict("audio",!remoteAudioAllowed)}>{remoteAudioAllowed?"Mute candidate":"Allow candidate mic"}</button></>}
 </div>{error&&<p role="alert" style={{color:"#fca5a5"}}>{error}</p>}
 </section>
}
