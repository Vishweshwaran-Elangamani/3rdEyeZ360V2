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
 if(phase==="INSTRUCTIONS")return <Instructions exam={exam} assessment={assessment} onStart={enterTemporaryInterview} onLogout={onExit}/>;
 if(phase==="WAITING")return <WaitScreen exam={exam} assessment={assessment} onExamStart={()=>setPhase("ACTIVE")} onReturnToDashboard={() => {
  console.warn(
    "[INTERVIEW] ActiveExam requested dashboard return; keeping TemporaryCandidate inside the active interview."
  );
  setPhase("ACTIVE");
}} onLogout={onExit}/>;
 if(phase==="ACTIVE")return <ActiveExam exam={exam} assessment={assessment} precheckArtifacts={artifacts} onComplete={()=>setPhase("DONE")} onReturnToDashboard={() => {
  console.warn(
    "[INTERVIEW] ActiveExam requested dashboard return; keeping TemporaryCandidate inside the active interview."
  );
  setPhase("ACTIVE");
}} onLogout={onExit}/>;
 return <main><h2>Interview completed</h2><button onClick={onExit}>Return</button></main>;
}