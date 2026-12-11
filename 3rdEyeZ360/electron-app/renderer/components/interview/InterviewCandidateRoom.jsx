import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import PreCheck from "../../pages/candidate/PreCheck";
import Instructions from "../../pages/candidate/Instructions";
import WaitScreen from "../../pages/candidate/WaitScreen";
import {captureDeviceLocation} from "./InterviewLocation";
import ActiveExam from "../../pages/candidate/ActiveExam";
const API = "http://localhost:3000";
export default function InterviewCandidateRoom({ assignment, onExit }) {
 const { accessToken } = useAuthStore();
 const [phase,setPhase]=useState("LOAD"),[exam,setExam]=useState(null),[assessment,setAssessment]=useState(null),[artifacts,setArtifacts]=useState(null),[error,setError]=useState("");
 const headers=useMemo(()=>({Authorization:`Bearer ${accessToken}`}),[accessToken]);
 useEffect(()=>{let mounted=true;axios.post(`${API}/api/interviews/assignments/${assignment.assignment_id}/candidate-flow`,{},{headers}).then(r=>{if(mounted){setExam(r.data.exam);setAssessment(r.data.assessment);setPhase("PRECHECK")}}).catch(e=>{if(mounted)setError(e.response?.data?.detail||e.message)});return()=>{mounted=false}},[assignment.assignment_id,accessToken]);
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
 try {
   const location=await captureDeviceLocation();
   await axios.post(`${API}/api/interviews/assignments/${assignment.assignment_id}/location/entry`,location,{headers});
 } catch(locationError) {
   console.warn("[INTERVIEW] Location verification unavailable",locationError);
 }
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
 if(phase==="ACTIVE")return <ActiveExam exam={exam} assessment={assessment} precheckArtifacts={artifacts} onComplete={()=>setPhase("DONE")} onReturnToDashboard={async () => {
  try {
    const response = await axios.get(
      `${API}/api/interviews/assignments/${assignment.assignment_id}/admission`,
      { headers }
    );

    const admissionStatus = response.data?.admission_status;

console.warn("[INTERVIEW ADMISSION CHECK]", {
  assignmentId: assignment.assignment_id,
  admissionStatus,
  interviewStatus: response.data?.interview_status,
  currentPhase: phase,
  assessmentId:
    assessment?.assessmentid ||
    assessment?.assessment_id
});
    const interviewStatus = response.data?.interview_status;

    if (
      interviewStatus === "STARTED" &&
      admissionStatus === "ADMITTED"
    ) {
      console.warn(
        "[INTERVIEW] Dashboard return ignored: candidate is still admitted."
      );
      return;
    }

    console.warn(
      "[INTERVIEW] Admission is no longer active. Restarting precheck."
    );

    setArtifacts(null);
    setPhase("PRECHECK");
  } catch (error) {
    console.error(
      "[INTERVIEW] Could not verify admission before leaving ActiveExam",
      error
    );
  }
}} onLogout={onExit}/>;
 return <main><h2>Interview completed</h2><button onClick={onExit}>Return</button></main>;
}
function InterviewAdmissionWaiting({assignmentId,accessToken,onApproved,onExit}) {
 const [state,setState]=React.useState("WAITING_FOR_START"),[message,setMessage]=React.useState(""),[count,setCount]=React.useState(0);
 const entering=React.useRef(false),requesting=React.useRef(false),approved=React.useRef(onApproved);
 React.useEffect(()=>{approved.current=onApproved},[onApproved]);
 React.useEffect(()=>{
  let alive=true;const headers={Authorization:`Bearer ${accessToken}`};
  const poll=async()=>{
   try {
    const {data}=await axios.get(`${API}/api/interviews/assignments/${assignmentId}/admission`,{headers});
    if(!alive)return;
    setState(data.admission_status);setCount(data.request_count||0);
    if(data.admission_status==="APPROVED"&&!entering.current){
      entering.current=true;
      try{await approved.current()}catch(e){if(alive)setMessage(e.message)}finally{entering.current=false}
    } else if(["STARTED","PAUSED"].includes(data.interview_status)&&["DISCONNECTED","REJECTED","REJOIN_REQUIRED"].includes(data.admission_status)&&!requesting.current){
      requesting.current=true;
      try{await axios.post(`${API}/api/interviews/assignments/${assignmentId}/request-entry`,{},{headers})}catch(e){if(alive)setMessage(e.response?.data?.detail||e.message)}finally{requesting.current=false}
    }
   }catch(e){if(alive)setMessage(e.response?.data?.detail||e.message)}
  };
  void window.electronAPI?.closeBrowser?.();
  poll();const timer=setInterval(poll,2500);
  return()=>{alive=false;clearInterval(timer)};
 },[assignmentId,accessToken]);
 const first=state==="WAITING_FOR_START";
 return <main style={{minHeight:"100vh",background:"#0b1222",color:"#f8fafc",display:"grid",placeItems:"center",fontFamily:"Segoe UI,sans-serif"}}><section style={{width:"min(560px,92vw)",padding:36,background:"#172238",border:"1px solid #334155",borderRadius:18,textAlign:"center"}}>
  <div style={{fontSize:38,marginBottom:12}}>◷</div><h1>{first?"Waiting for interviewer to start":state==="REJECTED"?"Entry declined. Please contact the interviewer":"Waiting for interviewer approval"}</h1>
  <p style={{color:"#a8b7d0",lineHeight:1.6}}>{first?"Your interview will open when the interviewer starts it.":"Your re-entry request is being reviewed. The interviewer will allow entry before you return to the secured browser."}</p>
  <p style={{color:"#a8b7d0",fontSize:13}}>Previous re-entry requests: {count}</p>{message&&<p style={{color:"#fca5a5"}}>{message}</p>}
  <button onClick={onExit} style={{padding:"10px 16px",background:"#334155",color:"white",border:0,borderRadius:9}}>Back</button>
 </section></main>;
}
