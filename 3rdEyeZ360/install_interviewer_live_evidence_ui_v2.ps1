$ErrorActionPreference='Stop'
$root='D:\3rdEyeZ360V2\3rdEyeZ360'
Set-Location $root
$file='electron-app\renderer\components\interview\InterviewLiveMonitor.jsx'
if(-not(Test-Path $file)){throw "Missing: $file"}
$stamp=Get-Date -Format 'yyyyMMdd_HHmmss'
$backup="$file.before_live_evidence_$stamp.bak"
Copy-Item $file $backup -Force

$component=@'
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import { useSocket } from "../../hooks/useSocket";

const API="http://localhost:3000";
const C={bg:"#081121",panel:"#101b2f",card:"#17243a",line:"#2c3c56",text:"#f8fafc",muted:"#9eb1ca",red:"#ff4757",amber:"#ffb020",green:"#20c978",blue:"#5b8cff"};
const pick=(...v)=>v.find(x=>x!==undefined&&x!==null&&x!=="");
const title=v=>String(v||"Monitoring event").replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
const btn=t=>({padding:"9px 13px",borderRadius:9,border:`1px solid ${t}`,background:`${t}20`,color:"#fff",fontWeight:800,cursor:"pointer"});

function useCandidateLive(socket, examId, assessmentId, candidateId, interviewerId){
 const [stream,setStream]=useState(null),[status,setStatus]=useState("waiting");
 const peerRef=useRef(null), pendingRef=useRef([]);
 const ids=useMemo(()=>({examid:examId,assessmentid:assessmentId,candidateid:candidateId,examinerid:interviewerId}),[examId,assessmentId,candidateId,interviewerId]);
 useEffect(()=>{
  if(!socket||!examId||!candidateId||!interviewerId)return;
  let disposed=false;
  const same=p=>String(p?.examid??p?.exam_id)===String(examId)&&String(p?.candidateid??p?.candidate_id)===String(candidateId);
  const close=()=>{try{peerRef.current?.close()}catch{} peerRef.current=null;pendingRef.current=[];if(!disposed)setStream(null)};
  const request=()=>{if(!socket.connected)return;setStatus("requesting");socket.emit("join_exam_room",{examid:examId});socket.emit("webrtc_request_stream",ids)};
  const offer=async p=>{if(!same(p)||!p.offer)return;close();try{const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});peerRef.current=pc;pc.ontrack=e=>{if(peerRef.current!==pc)return;const incoming=e.streams?.[0];if(incoming){setStream(incoming);setStatus("connected")}};pc.onicecandidate=e=>{if(e.candidate&&socket.connected)socket.emit("webrtc_ice_candidate",{...ids,target:"candidate",candidate:e.candidate.toJSON()})};pc.onconnectionstatechange=()=>{setStatus(pc.connectionState);if(["failed","closed"].includes(pc.connectionState))setStream(null)};await pc.setRemoteDescription(p.offer);for(const c of pendingRef.current)await pc.addIceCandidate(c);pendingRef.current=[];const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit("webrtc_answer",{...ids,answer:pc.localDescription.toJSON()})}catch(e){console.error("[Interviewer live] offer failed",e);setStatus("error")}};
  const ice=async p=>{if(!same(p)||p.target!=="examiner"||!p.candidate)return;const pc=peerRef.current;if(!pc?.remoteDescription){pendingRef.current.push(p.candidate);return}try{await pc.addIceCandidate(p.candidate)}catch(e){console.error("[Interviewer live] ICE failed",e)}};
  const ready=p=>{if(same(p))request()};
  const stopped=p=>{if(same(p)){setStream(null);setStatus(p.status||"offline")}};
  socket.on("webrtc_offer",offer);socket.on("webrtc_ice_candidate",ice);socket.on("webrtc_camera_ready",ready);socket.on("webrtc_camera_status",stopped);socket.on("connect",request);request();const retry=setInterval(()=>{if(!stream&&socket.connected)request()},5000);
  return()=>{disposed=true;clearInterval(retry);socket.off("webrtc_offer",offer);socket.off("webrtc_ice_candidate",ice);socket.off("webrtc_camera_ready",ready);socket.off("webrtc_camera_status",stopped);socket.off("connect",request);if(socket.connected)socket.emit("webrtc_stop_stream",ids);close()};
 },[socket,examId,assessmentId,candidateId,interviewerId]);
 return{stream,status};
}

function LiveVideo({stream,status}){const ref=useRef(null);useEffect(()=>{if(!ref.current)return;ref.current.srcObject=stream||null;if(stream)ref.current.play().catch(()=>{})},[stream]);return <div style={{background:"#020617",border:`1px solid ${C.line}`,borderRadius:14,overflow:"hidden",position:"relative",minHeight:330}}><video ref={ref} autoPlay playsInline muted style={{display:stream?"block":"none",width:"100%",height:380,objectFit:"contain",background:"#000"}}/>{!stream&&<div style={{height:380,display:"grid",placeItems:"center",textAlign:"center",color:C.muted}}><div><div style={{fontSize:42}}>◉</div><b style={{color:C.text}}>Waiting for candidate camera</b><div style={{marginTop:8,fontSize:13}}>Connection: {status}</div></div></div>}<span style={{position:"absolute",top:12,left:12,padding:"6px 10px",borderRadius:999,background:stream?"#064e3b":"#42161b",color:stream?"#86efac":"#fecaca",fontWeight:900,fontSize:12}}>{stream?"● LIVE":"● CONNECTING"}</span></div>}

export default function InterviewLiveMonitor({assignmentId}){
 const{accessToken,user}=useAuthStore();const socket=useSocket(accessToken);const headers=useMemo(()=>({Authorization:`Bearer ${accessToken}`}),[accessToken]);
 const[data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(""),[images,setImages]=useState({}),[loadingImages,setLoadingImages]=useState({});
 const load=useCallback(async()=>{try{const r=await axios.get(`${API}/api/interviews/assignments/${assignmentId}/monitor`,{headers});setData(r.data);setError("")}catch(e){setError(e.response?.data?.detail||e.message)}},[assignmentId,headers]);
 useEffect(()=>{load();const x=setInterval(load,3000);return()=>clearInterval(x)},[load]);
 const assessment=data?.assessment||{}, exam=data?.exam||{}, candidate=data?.candidate||{}, violations=Array.isArray(data?.violations)?data.violations:[], warnings=Array.isArray(data?.warnings)?data.warnings:[];
 const examId=pick(exam.examid,exam.exam_id,`INTEX-${assignmentId}`),assessmentId=pick(assessment.assessmentid,assessment.assessment_id,`INTASM-${assignmentId}`),candidateId=pick(candidate.userid,candidate.user_id,data?.assignment?.candidate_id),interviewerId=pick(user?.userid,user?.user_id,data?.assignment?.interviewer_id);
 const live=useCandidateLive(socket,examId,assessmentId,candidateId,interviewerId);
 const vcount=Number(pick(assessment.violationcount,assessment.violation_count,violations.filter(v=>String(v.review_status||v.reviewstatus)!=="REJECTED").length,0)),wcount=Number(pick(assessment.warningcount,assessment.warning_count,warnings.length,0)),threshold=Number(pick(assessment.violationthreshold,assessment.violation_threshold,exam.violationthreshold,exam.violation_threshold,0)),pending=Boolean(pick(assessment.interviewthresholdreviewpending,assessment.interview_threshold_review_pending,false));
 const getImage=useCallback(async v=>{const id=v.violationid||v.violation_id;if(!id||images[id]||loadingImages[id])return;setLoadingImages(x=>({...x,[id]:true}));try{const r=await axios.get(`${API}/api/violations/${id}/evidence`,{headers});const src=pick(r.data?.data_url,r.data?.dataurl,r.data?.image_url,r.data?.imageurl);setImages(x=>({...x,[id]:src||""}))}catch{setImages(x=>({...x,[id]:""}))}finally{setLoadingImages(x=>({...x,[id]:false}))}},[headers,images,loadingImages]);
 useEffect(()=>{violations.filter(v=>pick(v.evidenceavailable,v.evidence_available,v.evidenceobject,v.evidence_object,false)).slice(0,30).forEach(getImage)},[violations,getImage]);
 const review=async(v,status)=>{const id=v.violationid||v.violation_id;let reason="";if(status==="REJECTED"){reason=window.prompt("Reason for rejecting this evidence:","False positive")||"";if(!reason)return}setBusy(id+status);try{await axios.patch(`${API}/api/violations/${id}/review`,{status,reason},{headers});await load()}catch(e){setError(e.response?.data?.detail||e.message)}finally{setBusy("")}};
 const decide=async decision=>{if(decision==="TERMINATE"&&!window.confirm("Terminate this interview now?"))return;setBusy(decision);try{await axios.patch(`${API}/api/interviews/assignments/${assignmentId}/threshold-decision`,{decision},{headers});await load()}catch(e){setError(e.response?.data?.detail||e.message)}finally{setBusy("")}};
 return <div style={{color:C.text,display:"grid",gap:16}}>
  {pending&&<div style={{position:"sticky",top:8,zIndex:50,padding:18,borderRadius:14,border:`2px solid ${C.red}`,background:"linear-gradient(135deg,#49131b,#2a1017)",boxShadow:"0 12px 34px #ff475733"}}><b style={{fontSize:17,color:"#ffd2d7"}}>VIOLATION THRESHOLD REACHED: INTERVIEWER DECISION REQUIRED</b><p style={{margin:"8px 0 12px"}}>{vcount} of {threshold||"—"} active violations. Candidate monitoring remains active.</p><div style={{display:"flex",gap:10}}><button style={btn(C.green)} onClick={()=>decide("CONTINUE")} disabled={!!busy}>Continue interview</button><button style={btn(C.red)} onClick={()=>decide("TERMINATE")} disabled={!!busy}>Terminate interview</button></div></div>}
  {error&&<div style={{background:"#43141b",border:`1px solid ${C.red}`,padding:12,borderRadius:10,color:"#fecaca"}}>{error}</div>}
  <div style={{display:"grid",gridTemplateColumns:"minmax(430px,1.15fr) minmax(320px,.85fr)",gap:16,alignItems:"start"}}><section style={{background:C.panel,border:`1px solid ${C.line}`,borderRadius:16,padding:16,position:"sticky",top:100}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}><div><h3 style={{margin:0}}>Live candidate camera</h3><div style={{color:C.muted,fontSize:12,marginTop:4}}>{candidate.email||candidate.user_email||candidateId}</div></div><span style={{color:C.muted,fontSize:12}}>{live.status}</span></div><LiveVideo stream={live.stream} status={live.status}/></section>
  <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10}}><Stat n={wcount} t="Warnings" c={C.amber}/><Stat n={`${vcount}/${threshold||"—"}`} t="Active violations" c={C.red}/><Stat n={violations.length} t="Evidence" c={C.blue}/></div></div>
  <section style={{background:C.panel,border:`1px solid ${C.line}`,borderRadius:16,padding:16}}><h3 style={{marginTop:0}}>Violation evidence review</h3><p style={{color:C.muted,marginTop:-4}}>Review the captured frame before accepting or rejecting each violation.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(330px,1fr))",gap:14}}>{violations.map((v,i)=>{const id=v.violationid||v.violation_id||i,rs=String(pick(v.reviewstatus,v.review_status,"PENDING")).toUpperCase(),available=Boolean(pick(v.evidenceavailable,v.evidence_available,v.evidenceobject,v.evidence_object,false)),src=images[id];return <article key={id} style={{background:C.card,border:`1px solid ${rs==="ACCEPTED"?C.green:rs==="REJECTED"?C.red:C.line}`,borderRadius:13,overflow:"hidden"}}><div style={{height:210,background:"#020617",display:"grid",placeItems:"center"}}>{src?<img src={src} alt="Violation evidence" style={{width:"100%",height:"100%",objectFit:"contain"}}/>:<div style={{color:C.muted,textAlign:"center"}}>{loadingImages[id]?"Loading evidence...":available?"Evidence could not be loaded":"No evidence captured"}</div>}</div><div style={{padding:14}}><div style={{display:"flex",justifyContent:"space-between",gap:8}}><b style={{color:C.amber}}>{title(pick(v.issue,v.detail,v.detectiontype,v.detection_type))}</b><span style={{fontSize:11,color:C.muted}}>{pick(v.createdat,v.created_at,v.timestamp)?new Date(pick(v.createdat,v.created_at,v.timestamp)).toLocaleString():""}</span></div><p style={{color:C.muted,minHeight:38}}>{pick(v.message,v.detail,"Violation detected")}</p><div style={{fontSize:12}}>Confidence: <b>{Number(v.confidence||0).toFixed(2)}</b> · Review: <b style={{color:rs==="ACCEPTED"?C.green:rs==="REJECTED"?C.red:C.amber}}>{rs}</b></div>{pick(v.reviewreason,v.review_reason)&&<div style={{fontSize:12,color:C.muted,marginTop:5}}>Reason: {pick(v.reviewreason,v.review_reason)}</div>}<div style={{display:"flex",gap:8,marginTop:12}}><button style={btn(C.green)} disabled={!!busy||rs==="ACCEPTED"} onClick={()=>review(v,"ACCEPTED")}>Accept evidence</button><button style={btn(C.red)} disabled={!!busy||rs==="REJECTED"} onClick={()=>review(v,"REJECTED")}>Reject evidence</button></div></div></article>})}</div></section>
  <section style={{background:C.panel,border:`1px solid ${C.line}`,borderRadius:16,padding:16}}><h3 style={{marginTop:0}}>Warnings ({warnings.length})</h3><div style={{maxHeight:420,overflow:"auto",display:"grid",gap:8}}>{warnings.map((w,i)=><div key={w.warningid||w.warning_id||i} style={{background:C.card,borderLeft:`3px solid ${C.amber}`,padding:11,borderRadius:8}}><b>{title(pick(w.issue,w.detail,w.detectiontype,w.detection_type))}</b><div style={{color:C.muted,fontSize:12,marginTop:4}}>{pick(w.message,w.detail,"Warning detected")}</div></div>)}</div></section>
 </div>
}
function Stat({n,t,c}){return <div style={{background:C.card,border:`1px solid ${c}55`,borderRadius:12,padding:13}}><div style={{fontSize:11,color:C.muted}}>{t}</div><div style={{fontSize:24,fontWeight:900,color:c,marginTop:5}}>{n}</div></div>}
'@

[IO.File]::WriteAllText((Resolve-Path $file),$component,[Text.UTF8Encoding]::new($false))
Push-Location electron-app
try{npx.cmd vite build;if($LASTEXITCODE -ne 0){throw 'Renderer build failed'}}finally{Pop-Location}
Write-Host 'SUCCESS: live candidate camera and inline evidence review UI installed.' -ForegroundColor Green
Write-Host "Backup: $backup"
Write-Host 'Restart Electron from the project root.'
