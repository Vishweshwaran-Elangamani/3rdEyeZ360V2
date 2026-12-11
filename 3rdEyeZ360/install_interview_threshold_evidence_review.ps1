$ErrorActionPreference = 'Stop'
$root = 'D:\3rdEyeZ360V2\3rdEyeZ360'
Set-Location $root
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backup = Join-Path $root "_backup_interview_threshold_review_$stamp"
$targets = @(
  'backend\routes\assessment_routes.py',
  'backend\routes\interview_routes.py',
  'backend\routes\violation_routes.py',
  'electron-app\renderer\components\interview\InterviewLiveMonitor.jsx'
)
foreach($p in $targets){
  if(-not(Test-Path $p)){throw "Missing file: $p"}
  $d=Join-Path $backup $p; New-Item (Split-Path $d) -ItemType Directory -Force|Out-Null; Copy-Item $p $d -Force
}

$py = @'
from pathlib import Path
import re
root=Path("/workspace")

def read(rel): return (root/rel).read_text(encoding="utf-8")
def write(rel,s): (root/rel).write_text(s,encoding="utf-8",newline="\n")

# 1. Interview threshold never locks or terminates the TemporaryCandidate.
p='backend/routes/assessment_routes.py'; s=read(p)
if 'INTERVIEW_THRESHOLD_REVIEW_V1' not in s:
    start=s.index('    threshold_reached = False', s.index('async def detect_assessment_activity'))
    end=s.index('    payload = _merge_exam_into_assessment(updated, exam)', start)
    block='''    threshold_reached = False
    interview_threshold_event = False
    is_interview_assessment = (
        str(updated.get("source_type") or "").upper() == "INTERVIEW"
        or str(assessment_id).startswith("INTASM-IASN-")
        or str(updated.get("source_assignment_id") or "").startswith("IASN-")
    )
    # INTERVIEW_THRESHOLD_REVIEW_V1
    # Exams retain automatic LOCKED behavior. Interviews remain ACTIVE until
    # the assigned Interviewer explicitly decides to continue or terminate.
    if policy["violation"] and violation_count >= violation_threshold:
        current_status = _normalize_status(
            updated.get("status") or updated.get("assessmentstatus")
        )
        if current_status not in {"COMPLETED", "TERMINATED"}:
            if is_interview_assessment:
                already_pending = _bool_value(
                    updated,
                    "interviewthresholdreviewpending",
                    "interview_threshold_review_pending",
                    default=False,
                )
                interview_update = {
                    "status": "ACTIVE",
                    "assessmentstatus": "ACTIVE",
                    "assessment_status": "ACTIVE",
                    "interviewthresholdreached": True,
                    "interview_threshold_reached": True,
                    "interviewthresholdreviewpending": True,
                    "interview_threshold_review_pending": True,
                    "interviewerdecision": "PENDING",
                    "interviewer_decision": "PENDING",
                    "thresholdreachedat": now,
                    "threshold_reached_at": now,
                    "thresholdviolationcount": violation_count,
                    "threshold_violation_count": violation_count,
                    "violationthreshold": violation_threshold,
                    "violation_threshold": violation_threshold,
                    "requiresreentryapproval": False,
                    "requires_reentry_approval": False,
                    "updatedat": now,
                    "updated_at": now,
                }
                await db.assessments.update_one(
                    _assessment_query(assessment_id), {"$set": interview_update}
                )
                updated = await _get_assessment_doc(db, assessment_id)
                interview_threshold_event = not already_pending
            else:
                already_threshold_locked = _bool_value(
                    updated, "thresholdreached", "threshold_reached", default=False
                )
                threshold_update = {
                    "status": "LOCKED",
                    "assessmentstatus": "LOCKED",
                    "assessment_status": "LOCKED",
                    "thresholdreached": True,
                    "threshold_reached": True,
                    "thresholdreachedat": now,
                    "threshold_reached_at": now,
                    "thresholdviolationcount": violation_count,
                    "threshold_violation_count": violation_count,
                    "violationthreshold": violation_threshold,
                    "violation_threshold": violation_threshold,
                    "requiresreentryapproval": True,
                    "requires_reentry_approval": True,
                    "reentryapprovalconsumed": False,
                    "reentry_approval_consumed": False,
                    "activesessionid": None,
                    "active_session_id": None,
                    "lastheartbeatat": None,
                    "last_heartbeat_at": None,
                    "interruptedat": now,
                    "interrupted_at": now,
                    "interruptionreason": "Violation threshold reached",
                    "interruption_reason": "Violation threshold reached",
                    "interruptionsource": "VIOLATION_THRESHOLD",
                    "interruption_source": "VIOLATION_THRESHOLD",
                    "exittime": now,
                    "exit_time": now,
                    "attendance_left_at": now,
                    "attendanceleftat": now,
                    "updatedat": now,
                    "updated_at": now,
                }
                await db.assessments.update_one(
                    _assessment_query(assessment_id), {"$set": threshold_update}
                )
                updated = await _get_assessment_doc(db, assessment_id)
                threshold_reached = not already_threshold_locked
'''
    s=s[:start]+block+s[end:]
    # Add interview flags to payload and socket response while generic threshold remains false.
    needle='    payload["threshold_reached"] = payload["thresholdreached"]\n'
    add='''    payload["threshold_reached"] = payload["thresholdreached"]
    payload["interviewthresholdreached"] = _bool_value(updated, "interviewthresholdreached", "interview_threshold_reached", default=False)
    payload["interview_threshold_reached"] = payload["interviewthresholdreached"]
    payload["interviewthresholdreviewpending"] = _bool_value(updated, "interviewthresholdreviewpending", "interview_threshold_review_pending", default=False)
    payload["interview_threshold_review_pending"] = payload["interviewthresholdreviewpending"]
'''
    if needle not in s: raise SystemExit('assessment payload threshold anchor missing')
    s=s.replace(needle,add,1)
    # Emit interviewer-only semantic event. Do not emit assessment_locked for interviews.
    marker='    if threshold_reached:\n'
    pos=s.index(marker, s.index('async def detect_assessment_activity'))
    event='''    if interview_threshold_event:
        await emit_assessment_event("interview_threshold_reached", {
            **socket_payload,
            "action": "INTERVIEW_THRESHOLD_REVIEW",
            "status": "ACTIVE",
            "interview_threshold_reached": True,
            "interview_threshold_review_pending": True,
            "reason": "Violation threshold reached; interviewer review required",
        })
        await emit_assessment_event("assessment_updated", payload)
'''
    s=s[:pos]+event+s[pos:]
write(p,s)

# 2. Add interviewer decision and richer monitor data.
p='backend/routes/interview_routes.py'; s=read(p)
if 'INTERVIEW_THRESHOLD_DECISION_V1' not in s:
    anchor='# INTERVIEWER ASSIGNMENT MONITOR ENDPOINT'
    pos=s.index(anchor)
    endpoint='''# INTERVIEW_THRESHOLD_DECISION_V1
@router.patch("/assignments/{assignment_id}/threshold-decision")
async def decide_interview_threshold(
    assignment_id: str,
    payload: dict,
    user=Depends(require_role("Interviewer", "Admin")),
):
    db = get_db()
    assignment = await db.interview_assignments.find_one({"assignment_id": assignment_id})
    if not assignment:
        raise HTTPException(404, "Interview assignment not found")
    if user.get("role") != "Admin" and str(assignment.get("interviewer_id")) != str(user.get("user_id")):
        raise HTTPException(403, "This interview is not assigned to this interviewer")
    decision = str(payload.get("decision") or "").strip().upper()
    if decision not in {"CONTINUE", "TERMINATE"}:
        raise HTTPException(400, "decision must be CONTINUE or TERMINATE")
    assessment_id = f"INTASM-{assignment_id}"
    assessment = await db.assessments.find_one({"$or": [{"assessmentid": assessment_id}, {"assessment_id": assessment_id}]})
    if not assessment:
        raise HTTPException(404, "Interview assessment not found")
    current_time = now()
    update = {
        "interviewerdecision": decision,
        "interviewer_decision": decision,
        "interviewerdecidedby": user.get("user_id"),
        "interviewer_decided_by": user.get("user_id"),
        "interviewerdecidedat": current_time,
        "interviewer_decided_at": current_time,
        "interviewthresholdreviewpending": False,
        "interview_threshold_review_pending": False,
        "updatedat": current_time,
        "updated_at": current_time,
    }
    if decision == "CONTINUE":
        update.update({
            "status": "ACTIVE", "assessmentstatus": "ACTIVE", "assessment_status": "ACTIVE",
            "interviewthresholdreached": False, "interview_threshold_reached": False,
            "requiresreentryapproval": False, "requires_reentry_approval": False,
        })
    else:
        update.update({
            "status": "TERMINATED", "assessmentstatus": "TERMINATED", "assessment_status": "TERMINATED",
            "finalstatus": "TERMINATED", "final_status": "TERMINATED",
            "isfinalized": True, "is_finalized": True,
            "activesessionid": None, "active_session_id": None,
            "finalizedreason": "INTERVIEWER_TERMINATED", "finalized_reason": "INTERVIEWER_TERMINATED",
            "finalizedat": current_time, "finalized_at": current_time,
        })
    await db.assessments.update_one({"_id": assessment["_id"]}, {"$set": update})
    updated = await db.assessments.find_one({"_id": assessment["_id"]})
    return {"message": f"Interview threshold decision: {decision}", "assessment": clean(updated)}

'''
    s=s[:pos]+endpoint+s[pos:]
# Monitor currently reads violations, add warnings and return them.
if '"warnings": [clean(item) for item in warnings]' not in s:
    vneedle='''    violations = await db.violations.find({
        "$or": [
            {"assessmentid": bridge_assessment_id},
            {"assessment_id": bridge_assessment_id}
        ]
    }).sort("created_at", -1).to_list(300)
'''
    if vneedle not in s: raise SystemExit('monitor violation query anchor missing')
    replacement=vneedle+'''    warnings = await db.warnings.find({
        "$or": [
            {"assessmentid": bridge_assessment_id},
            {"assessment_id": bridge_assessment_id}
        ]
    }).sort("created_at", -1).to_list(300)
'''
    s=s.replace(vneedle,replacement,1)
    s=s.replace('''        "violations": [clean(item) for item in violations]
''','''        "violations": [clean(item) for item in violations],
        "warnings": [clean(item) for item in warnings]
''',1)
write(p,s)

# 3. Evidence review accepts ACCEPTED or REJECTED. Rejected remains auditable and is excluded from active count.
p='backend/routes/violation_routes.py'; s=read(p)
start=s.index('@router.patch("/{violation_id}/review")')
end=s.index('@router.get("/{exam_id}/{candidate_id}/events")',start)
review='''@router.patch("/{violation_id}/review")
async def review_violation(
    violation_id: str,
    body: dict,
    current_user=Depends(require_role("Examiner", "Interviewer", "Admin")),
):
    db = get_db()
    violation = await db.violations.find_one(_violation_query(violation_id))
    if not violation:
        raise HTTPException(status_code=404, detail="Violation not found")
    exam_id = violation.get("exam_id") or violation.get("examid")
    await _ensure_exam_access(db, exam_id, current_user)
    requested_status = str(body.get("status") or "").strip().upper()
    if requested_status not in {"ACCEPTED", "REJECTED"}:
        raise HTTPException(status_code=400, detail="status must be ACCEPTED or REJECTED")
    reason = str(body.get("reason") or body.get("note") or body.get("review_note") or "").strip()
    if requested_status == "REJECTED" and not reason:
        raise HTTPException(status_code=400, detail="A rejection reason is required")
    user_id = _user_id(current_user)
    now = datetime.utcnow()
    update = {
        "reviewstatus": requested_status,
        "review_status": requested_status,
        "reviewedby": user_id,
        "reviewed_by": user_id,
        "reviewedat": now,
        "reviewed_at": now,
        "reviewreason": reason,
        "review_reason": reason,
        "excludedfromconfirmedcount": requested_status == "REJECTED",
        "excluded_from_confirmed_count": requested_status == "REJECTED",
        "status": "DISMISSED" if requested_status == "REJECTED" else "ACTIVE",
    }
    await db.violations.update_one({"_id": violation["_id"]}, {"$set": update})
    assessment_id = violation.get("assessment_id") or violation.get("assessmentid")
    active_count = await db.violations.count_documents({
        "$and": [
            _assessment_query(assessment_id),
            {"status": {"$ne": "DISMISSED"}},
            {"review_status": {"$ne": "REJECTED"}},
        ]
    })
    await db.assessments.update_one(
        _assessment_query(assessment_id),
        {"$set": {"violationcount": active_count, "violation_count": active_count, "updatedat": now, "updated_at": now}},
    )
    updated = await db.violations.find_one({"_id": violation["_id"]})
    assessment = await _find_assessment(db, assessment_id)
    normalized = _normalize_violation(updated)
    await emit_violation_event("violation_reviewed", normalized, assessment)
    return {
        "message": f"Violation evidence {requested_status.lower()}",
        "violation": normalized,
        "assessment": _serialize(assessment),
        "violationcount": active_count,
        "violation_count": active_count,
    }
'''
s=s[:start]+review+s[end:]
write(p,s)

# 4. Replace obsolete custom monitor with Examiner-style monitoring/evidence review dashboard.
p='electron-app/renderer/components/interview/InterviewLiveMonitor.jsx'
component=r'''import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";

const API = "http://localhost:3000";
const color = { panel:"#111827", card:"#182235", line:"#334155", text:"#f8fafc", muted:"#94a3b8", red:"#ef4444", amber:"#f59e0b", green:"#22c55e", blue:"#60a5fa" };
const pick=(...v)=>v.find(x=>x!==undefined&&x!==null&&x!=="");
const label=v=>String(v||"Monitoring event").replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export default function InterviewLiveMonitor({ assignmentId }) {
  const { accessToken } = useAuthStore();
  const headers = useMemo(()=>({Authorization:`Bearer ${accessToken}`}),[accessToken]);
  const [data,setData]=useState(null), [error,setError]=useState(""), [busy,setBusy]=useState("");
  const [evidence,setEvidence]=useState(null), [evidenceLoading,setEvidenceLoading]=useState(false);

  const load=useCallback(async()=>{
    try { const r=await axios.get(`${API}/api/interviews/assignments/${assignmentId}/monitor`,{headers}); setData(r.data); setError(""); }
    catch(e){setError(e.response?.data?.detail||e.message||"Unable to load interview monitoring.");}
  },[assignmentId,headers]);
  useEffect(()=>{void load();const id=setInterval(load,3000);return()=>clearInterval(id);},[load]);

  const assessment=data?.assessment||{};
  const violations=Array.isArray(data?.violations)?data.violations:[];
  const warnings=Array.isArray(data?.warnings)?data.warnings:[];
  const violationCount=Number(pick(assessment.violationcount,assessment.violation_count,violations.filter(v=>v.status!=="DISMISSED").length,0));
  const warningCount=Number(pick(assessment.warningcount,assessment.warning_count,warnings.length,0));
  const threshold=Number(pick(assessment.violationthreshold,assessment.violation_threshold,data?.exam?.violationthreshold,data?.exam?.violation_threshold,0));
  const pending=Boolean(pick(assessment.interviewthresholdreviewpending,assessment.interview_threshold_review_pending,false));

  const review=async(v,status)=>{
    const id=v.violationid||v.violation_id;if(!id)return;
    let reason="";if(status==="REJECTED"){reason=window.prompt("Reason for rejecting/removing this evidence:","False positive")||"";if(!reason)return;}
    setBusy(`${id}:${status}`);setError("");
    try{await axios.patch(`${API}/api/violations/${id}/review`,{status,reason},{headers});await load();}
    catch(e){setError(e.response?.data?.detail||e.message||"Evidence review failed.");}
    finally{setBusy("");}
  };
  const showEvidence=async(v)=>{
    const id=v.violationid||v.violation_id;if(!id)return;
    setEvidenceLoading(true);setError("");
    try{const r=await axios.get(`${API}/api/violations/${id}/evidence`,{headers});setEvidence({...v,...r.data});}
    catch(e){setError(e.response?.data?.detail||e.message||"Evidence image is unavailable.");}
    finally{setEvidenceLoading(false);}
  };
  const decide=async(decision)=>{
    if(decision==="TERMINATE"&&!window.confirm("Terminate this interview now?"))return;
    setBusy(decision);setError("");
    try{await axios.patch(`${API}/api/interviews/assignments/${assignmentId}/threshold-decision`,{decision},{headers});await load();}
    catch(e){setError(e.response?.data?.detail||e.message||"Interview decision failed.");}
    finally{setBusy("");}
  };

  return <div style={{marginTop:16,color:color.text}}>
    {pending&&<div style={{position:"sticky",top:8,zIndex:20,padding:16,borderRadius:12,border:`2px solid ${color.red}`,background:"#3b1017",boxShadow:"0 12px 35px rgba(239,68,68,.28)",marginBottom:14}}>
      <b style={{display:"block",color:"#fecaca",fontSize:16}}>VIOLATION THRESHOLD REACHED: INTERVIEWER DECISION REQUIRED</b>
      <div style={{marginTop:6,color:"#ffe4e6"}}>{violationCount} of {threshold||"—"} active violations. The interview remains active until the Interviewer decides.</div>
      <div style={{display:"flex",gap:10,marginTop:12}}><button disabled={!!busy} onClick={()=>decide("CONTINUE")} style={btn(color.green)}>Continue interview</button><button disabled={!!busy} onClick={()=>decide("TERMINATE")} style={btn(color.red)}>Terminate interview</button></div>
    </div>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(120px,1fr))",gap:10,marginBottom:14}}>
      <Stat title="Warnings" value={warningCount} tone={color.amber}/><Stat title="Active violations" value={`${violationCount}/${threshold||"—"}`} tone={color.red}/><Stat title="Evidence records" value={violations.length} tone={color.blue}/>
    </div>
    {error&&<div style={{padding:11,background:"#3b1017",border:`1px solid ${color.red}`,borderRadius:9,color:"#fecaca",marginBottom:12}}>{error}</div>}
    <section style={{background:color.panel,border:`1px solid ${color.line}`,borderRadius:12,padding:14,marginBottom:14}}><h3 style={{marginTop:0}}>Warnings ({warnings.length})</h3>
      {!warnings.length?<p style={{color:color.muted}}>No warnings recorded.</p>:warnings.slice(0,100).map((w,i)=><Event key={w.warningid||w.warning_id||i} item={w} tone={color.amber}/>)}</section>
    <section style={{background:color.panel,border:`1px solid ${color.line}`,borderRadius:12,padding:14}}><h3 style={{marginTop:0}}>Violations and evidence ({violations.length})</h3>
      {!violations.length?<p style={{color:color.muted}}>No violations recorded.</p>:violations.map((v,i)=>{const id=v.violationid||v.violation_id;const reviewStatus=pick(v.reviewstatus,v.review_status,"PENDING");const available=Boolean(pick(v.evidenceavailable,v.evidence_available,v.evidenceobject,v.evidence_object,false));return <article key={id||i} style={{padding:13,border:`1px solid ${color.line}`,borderRadius:10,background:color.card,marginBottom:10,opacity:reviewStatus==="REJECTED"?.65:1}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><b style={{color:color.amber}}>{label(pick(v.issue,v.detail,v.detectiontype,v.detection_type))}</b><span style={{color:color.muted,fontSize:12}}>{pick(v.createdat,v.created_at,v.timestamp)?new Date(pick(v.createdat,v.created_at,v.timestamp)).toLocaleString():""}</span></div>
        <p style={{margin:"8px 0",color:color.text}}>{pick(v.message,v.detail,"Violation detected")}</p><div style={{fontSize:12,color:color.muted}}>Confidence: {Number(v.confidence||0).toFixed(2)} · Evidence: {available?"Available":"Unavailable"} · Review: <b style={{color:reviewStatus==="ACCEPTED"?color.green:reviewStatus==="REJECTED"?color.red:color.amber}}>{reviewStatus}</b></div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:10}}>{available&&<button disabled={evidenceLoading} onClick={()=>showEvidence(v)} style={btn(color.blue)}>View evidence</button>}<button disabled={!!busy||reviewStatus==="ACCEPTED"} onClick={()=>review(v,"ACCEPTED")} style={btn(color.green)}>Accept evidence</button><button disabled={!!busy||reviewStatus==="REJECTED"} onClick={()=>review(v,"REJECTED")} style={btn(color.red)}>Reject / remove</button></div>
      </article>})}</section>
    {evidence&&<div onMouseDown={e=>{if(e.target===e.currentTarget)setEvidence(null)}} style={{position:"fixed",inset:0,zIndex:1000,background:"rgba(0,0,0,.82)",display:"grid",placeItems:"center",padding:24}}><div style={{maxWidth:900,width:"100%",background:color.panel,border:`1px solid ${color.line}`,borderRadius:14,padding:18}}><div style={{display:"flex",justifyContent:"space-between"}}><h3 style={{marginTop:0}}>Violation evidence</h3><button onClick={()=>setEvidence(null)} style={btn(color.red)}>Close</button></div><img alt="Violation evidence" src={evidence.data_url||evidence.dataurl||evidence.image_url||evidence.imageurl} style={{width:"100%",maxHeight:"70vh",objectFit:"contain",background:"#000",borderRadius:10}}/></div></div>}
  </div>;
}
function Stat({title,value,tone}){return <div style={{padding:13,border:`1px solid ${tone}55`,borderRadius:10,background:color.card}}><div style={{color:color.muted,fontSize:11}}>{title}</div><div style={{color:tone,fontWeight:900,fontSize:22,marginTop:4}}>{value}</div></div>}
function Event({item,tone}){return <div style={{padding:10,borderLeft:`3px solid ${tone}`,background:color.card,borderRadius:7,marginBottom:8}}><b>{label(pick(item.issue,item.detail,item.detectiontype,item.detection_type))}</b><div style={{color:color.muted,fontSize:12,marginTop:4}}>{pick(item.message,item.detail,"Warning detected")}</div></div>}
function btn(tone){return {padding:"8px 12px",borderRadius:8,border:`1px solid ${tone}`,background:`${tone}22`,color:"#fff",fontWeight:800,cursor:"pointer"}}
'''
write(p,component)
print('patched')
'@

$py | docker run --rm -i -v "D:\3rdEyeZ360V2\3rdEyeZ360:/workspace" python:3.11-slim python -
if($LASTEXITCODE -ne 0){throw 'Source patch failed'}

docker run --rm -v "D:\3rdEyeZ360V2\3rdEyeZ360:/workspace" -w /workspace python:3.11-slim python -m py_compile backend/routes/assessment_routes.py backend/routes/interview_routes.py backend/routes/violation_routes.py
if($LASTEXITCODE -ne 0){throw 'Python validation failed'}

Push-Location electron-app
try { npx.cmd vite build; if($LASTEXITCODE -ne 0){throw 'Renderer build failed'} } finally { Pop-Location }

docker compose up -d --build --force-recreate backend
if($LASTEXITCODE -ne 0){throw 'Backend rebuild failed'}
Start-Sleep 8
$null=Invoke-RestMethod 'http://localhost:3000/openapi.json' -TimeoutSec 10

Write-Host 'SUCCESS: interview threshold review and evidence workflow installed.' -ForegroundColor Green
Write-Host "Backup: $backup"
Write-Host 'Restart Electron from the project root before testing.'
