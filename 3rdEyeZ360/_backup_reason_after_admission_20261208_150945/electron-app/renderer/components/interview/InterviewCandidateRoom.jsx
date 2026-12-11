import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import PreCheck from "../../pages/candidate/PreCheck";
import Instructions from "../../pages/candidate/Instructions";
import WaitScreen from "../../pages/candidate/WaitScreen";
import ActiveExam from "../../pages/candidate/ActiveExam";
const API = "http://localhost:3000";
export default function InterviewCandidateRoom({ assignment, onExit }) {
 const { accessToken } = useAuthStore();
 const [phase,setPhase]=useState("LOAD"),[exam,setExam]=useState(null),[assessment,setAssessment]=useState(null),[artifacts,setArtifacts]=useState(null),[error,setError]=useState("");
 const headers=useMemo(()=>({Authorization:`Bearer ${accessToken}`}),[accessToken]);
 useEffect(()=>{let mounted=true;axios.post(`${API}/api/interviews/assignments/${assignment.assignment_id}/candidate-flow`,{},{headers}).then(r=>{if(mounted){setExam(r.data.exam);setAssessment(r.data.assessment);setPhase(r.data.assessment?.hasenteredexam || r.data.assessment?.has_entered_exam ? "WAITING" : "PRECHECK")}}).catch(e=>{if(mounted)setError(e.response?.data?.detail||e.message)});return()=>{mounted=false}},[assignment.assignment_id,accessToken]);
 // TEMPORARY_INTERVIEW_ENTRY_BOOTSTRAP_V1
 const enterTemporaryInterview = async () => {
   setError("");

   try {
     const assessmentId =
       assessment?.assessmentid ||
       assessment?.assessment_id;

     if (!assessmentId) {
       throw new Error(
         "Temporary interview assessment ID is unavailable."
       );
     }

     const sessionId =
       "INTSES-" +
       assignment.assignment_id +
       "-" +
       Date.now();

     const response = await axios.post(
       API +
         "/api/assessments/" +
         assessmentId +
         "/enter",
       {
         sessionid: sessionId,
         session_id: sessionId,
         fromwaitingroom: false,
         from_waiting_room: false
       },
       { headers }
     );

     const enteredAssessment =
       response.data?.assessment ||
       response.data;

     if (enteredAssessment) {
       setAssessment((current) => ({
         ...current,
         ...enteredAssessment,
         activesessionid:
           enteredAssessment.activesessionid ||
           enteredAssessment.active_session_id ||
           sessionId,
         active_session_id:
           enteredAssessment.active_session_id ||
           enteredAssessment.activesessionid ||
           sessionId
       }));
     }

     setPhase("ACTIVE");
   }
   catch (entryError) {
     console.error(
       "[TEMPORARY INTERVIEW] Entry bootstrap failed",
       entryError
     );

     setError(
       entryError.response?.data?.detail ||
       entryError.message ||
       "Unable to enter the temporary interview."
     );
   }
 };
 if(error)return <main><h2>Interview failed</h2><p>{error}</p><button onClick={onExit}>Back</button></main>;
 if(!exam||!assessment)return <main>Preparing exact Candidate flow...</main>;
 if(phase==="PRECHECK")return <PreCheck exam={exam} accessToken={accessToken} interviewAssignmentId={assignment.assignment_id} interviewProfilePictureUrl={assignment.profile_picture_url||""} reuseExistingSetup={false} onPass={x=>{setArtifacts(x);setPhase("INSTRUCTIONS")}} onBack={onExit} onLogout={onExit}/>;
 if(phase==="INSTRUCTIONS")return <Instructions exam={exam} assessment={assessment} onStart={() => setPhase("WAITING")} onLogout={onExit}/>;
   if(phase==="WAITING")return <InterviewAdmissionWaiting assignmentId={assignment.assignment_id} accessToken={accessToken} onApproved={enterTemporaryInterview} onExit={onExit}/>;
 if(phase==="ACTIVE")return <ActiveExam exam={exam} assessment={assessment} precheckArtifacts={artifacts} onComplete={()=>setPhase("DONE")} onReturnToDashboard={() => {
  console.warn(
    "[INTERVIEW] ActiveExam requested dashboard return; keeping TemporaryCandidate inside the active interview."
  );
  setPhase("WAITING");
}} onLogout={onExit}/>;
 return <main><h2>Interview completed</h2><button onClick={onExit}>Return</button></main>;
}
function InterviewAdmissionWaiting({assignmentId,accessToken,onApproved,onExit}) {
 const [state,setState]=React.useState("WAITING_FOR_START"),[reason,setReason]=React.useState(""),[message,setMessage]=React.useState(""),[sending,setSending]=React.useState(false),[count,setCount]=React.useState(0);
 const entering=React.useRef(false), approved=React.useRef(onApproved);
 React.useEffect(()=>{approved.current=onApproved},[onApproved]);
 React.useEffect(()=>{
  let alive=true;const headers={Authorization:`Bearer ${accessToken}`};
  const poll=async()=>{try{const {data}=await axios.get(`${API}/api/interviews/assignments/${assignmentId}/admission`,{headers});if(!alive)return;
    setState(data.admission_status);setCount(data.request_count||0);
    if(data.admission_status==="APPROVED"&&!entering.current){entering.current=true;try{await approved.current()}finally{entering.current=false}}
  }catch(e){if(alive)setMessage(e.response?.data?.detail||e.message)}};
  void window.electronAPI?.closeBrowser?.();void window.electronAPI?.stopCapture?.();
  poll();const timer=setInterval(poll,2500);return()=>{alive=false;clearInterval(timer)};
 },[assignmentId,accessToken]);
 const submit=async()=>{if(reason.trim().length<5){setMessage("Please explain why you left (at least 5 characters).");return}setSending(true);setMessage("");try{await axios.post(`${API}/api/interviews/assignments/${assignmentId}/request-entry`,{reason:reason.trim()},{headers:{Authorization:`Bearer ${accessToken}`}});setState("REJOIN_PENDING")}catch(e){setMessage(e.response?.data?.detail||e.message)}finally{setSending(false)}};
 const first=state==="WAITING_FOR_START";const pending=state==="REJOIN_PENDING";
 return <main style={{minHeight:"100vh",background:"#0b1222",color:"#f8fafc",display:"grid",placeItems:"center",fontFamily:"Segoe UI,sans-serif"}}><section style={{width:"min(560px,92vw)",padding:36,background:"#172238",border:"1px solid #334155",borderRadius:18}}>
  <h1 style={{marginTop:0}}>{first?"Waiting for interviewer to start":pending?"Re-entry request pending":state==="REJECTED"?"Re-entry declined":"Request to rejoin interview"}</h1>
  <p style={{color:"#a8b7d0"}}>{first?"Your interview will open after the interviewer starts it.":pending?"Your reason has been sent. Wait for the interviewer to allow entry.":"The interview browser is closed. Explain why you left to request access again."}</p>
  {!first&&!pending&&<><label style={{display:"block",marginBottom:8}}>Reason for leaving</label><textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={1000} rows={4} style={{width:"100%",boxSizing:"border-box",borderRadius:9,padding:12,background:"#0b1222",color:"white",border:"1px solid #475569"}}/><button disabled={sending||reason.trim().length<5} onClick={submit} style={{marginTop:12,padding:"11px 18px",borderRadius:9,background:"#526bfa",color:"white",border:0}}>Request Re-entry</button></>}
  <p style={{color:"#a8b7d0",fontSize:13}}>Previous requests: {count}</p>{message&&<p style={{color:"#fca5a5"}}>{message}</p>}<button onClick={onExit} style={{padding:"10px 16px",background:"#334155",color:"white",border:0,borderRadius:9}}>Back</button>
 </section></main>;
}
