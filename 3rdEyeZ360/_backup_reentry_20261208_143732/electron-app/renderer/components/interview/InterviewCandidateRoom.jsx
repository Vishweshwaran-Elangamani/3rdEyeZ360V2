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
 const [state,setState]=React.useState("WAITING_FOR_START"),[message,setMessage]=React.useState("");
 const busy=React.useRef(false);
 React.useEffect(()=>{let active=true;const headers={Authorization:`Bearer ${accessToken}`};
 const poll=async()=>{try{const {data}=await axios.get(`${API}/api/interviews/assignments/${assignmentId}/admission`,{headers});if(!active)return;setState(data.admission_status);
 if(data.admission_status==="APPROVED"&&!busy.current){busy.current=true;try{await onApproved()}finally{busy.current=false}}
 else if(data.interview_status==="STARTED"&&!["APPROVED","ADMITTED","REJOIN_PENDING","REJECTED"].includes(data.admission_status)){await axios.post(`${API}/api/interviews/assignments/${assignmentId}/request-entry`,{},{headers})}
 }catch(e){if(active)setMessage(e.response?.data?.detail||e.message)}};
 poll();const timer=setInterval(poll,2500);return()=>{active=false;clearInterval(timer)}},[assignmentId,accessToken,onApproved]);
 return <main style={{minHeight:"100vh",background:"#0b1222",color:"#f8fafc",display:"grid",placeItems:"center",fontFamily:"Segoe UI,sans-serif"}}><section style={{maxWidth:560,padding:38,background:"#172238",border:"1px solid #334155",borderRadius:20,textAlign:"center"}}><div style={{fontSize:42}}>◷</div><h1>{state==="WAITING_FOR_START"?"Waiting for interviewer to start":state==="REJECTED"?"Entry declined":"Waiting for interviewer to allow entry"}</h1><p style={{color:"#a8b7d0",lineHeight:1.7}}>Keep this window open. Your interview workspace will open only when the interviewer permits entry.</p>{message&&<p style={{color:"#fca5a5"}}>{message}</p>}<button onClick={onExit} style={{padding:"10px 18px",borderRadius:10,background:"#334155",color:"white",border:0}}>Back</button></section></main>
}
