$ErrorActionPreference='Stop'
$root='D:\3rdEyeZ360V2\3rdEyeZ360'; Set-Location $root
$stamp=Get-Date -Format 'yyyyMMdd_HHmmss'; $backup=Join-Path $root "_backup_interview_live_detection_$stamp"
$files=@('electron-app\renderer\components\interview\InterviewLiveMonitor.jsx','backend\routes\assessment_routes.py','python-api\detectors\eye_detector.py','python-api\detectors\pose_detector.py','python-api\detectors\face_detector.py','python-api\detectors\phone_detector.py')
foreach($f in $files){if(-not(Test-Path $f)){throw "Missing: $f"};$d=Join-Path $backup $f;New-Item (Split-Path $d) -ItemType Directory -Force|Out-Null;Copy-Item $f $d -Force}
$py=@'
from pathlib import Path
import re
root=Path('/workspace')
def rd(p): return (root/p).read_text(encoding='utf-8')
def wr(p,s): (root/p).write_text(s,encoding='utf-8',newline='\n')

# Live view: use the project's proven Examiner WebRTC hook instead of duplicate custom signaling.
p='electron-app/renderer/components/interview/InterviewLiveMonitor.jsx';s=rd(p)
if 'useExaminerWebRTC' not in s:
 s=s.replace('import { useSocket } from "../../hooks/useSocket";','import { useSocket } from "../../hooks/useSocket";\nimport useExaminerWebRTC from "../../services/examinerWebRTC";')
start=s.find('function useCandidateLive(')
end=s.find('function LiveVideo(',start)
if start>=0 and end>start:s=s[:start]+s[end:]
old='const live=useCandidateLive(socket,examId,assessmentId,candidateId,interviewerId);'
new='''const rtc = useExaminerWebRTC(socket, examId, interviewerId);
 const live = { stream: candidateId ? rtc.streams[String(candidateId)] : null, status: candidateId ? (rtc.states[String(candidateId)] || "waiting") : "waiting" };
 useEffect(()=>{ if(socket?.connected && candidateId && assessmentId) rtc.requestStream(candidateId, assessmentId, true); },[socket?.connected,candidateId,assessmentId,examId,interviewerId]);'''
if old not in s and 'const rtc = useExaminerWebRTC' not in s: raise SystemExit('live hook anchor missing')
s=s.replace(old,new,1)
wr(p,s)

# Server stability: use position-based insertion so formatting changes do not break the installer.
p='backend/routes/assessment_routes.py';s=rd(p)
if 'INTERVIEW_DETECTION_STABILITY_V2' not in s:
 function_start=s.index('async def detect_assessment_activity')
 detection_pos=s.index('    detection_key = ', function_start)
 insert="""    # INTERVIEW_DETECTION_STABILITY_V2
    previous_counter = await db.detection_counters.find_one({
        \"assessmentid\": assessment_id, \"candidateid\": candidate_id,
        \"examid\": exam_id,
        \"detectionkey\": f\"{_safe_key(detection_type)}:{_safe_key(detail)}\",
    }) or {}
    previous_seen = previous_counter.get(\"lastseenat\") or previous_counter.get(\"last_seen_at\")
    is_interview_detection = (
        str(assessment.get(\"source_type\") or \"\").upper() == \"INTERVIEW\"
        or str(assessment_id).startswith(\"INTASM-IASN-\")
    )
    if isinstance(previous_seen, datetime) and (now - previous_seen).total_seconds() > 2.5:
        await db.detection_counters.update_one(
            {\"assessmentid\": assessment_id, \"candidateid\": candidate_id,
             \"examid\": exam_id,
             \"detectionkey\": f\"{_safe_key(detection_type)}:{_safe_key(detail)}\"},
            {\"$set\": {\"count\": 0}},
        )
"""
 s=s[:detection_pos]+insert+s[detection_pos:]
 policy_pos=s.index('    policy = _detection_policy(detection_type, detail, count)', function_start)
 policy_end=s.index('\n', policy_pos)+1
 stable="""    if is_interview_detection:
        key = _safe_key(detail or detection_type)
        minimum_confidence = {
            \"multiple_faces\": 0.78, \"multiple_face\": 0.78,
            \"phone_detected\": 0.68, \"mobile_phone\": 0.68, \"cell_phone\": 0.68,
            \"looking_left\": 0.76, \"looking_right\": 0.76, \"looking_down\": 0.78,
            \"head_looking_left\": 0.76, \"head_looking_right\": 0.76, \"head_looking_down\": 0.78,
            \"eye_gaze_left\": 0.80, \"eye_gaze_right\": 0.80, \"eye_gaze_down\": 0.82,
            \"eyes_closed\": 0.82, \"face_missing\": 0.70,
            \"background_speech\": 0.80, \"candidate_continuity_review\": 0.85,
        }.get(key, 0.70)
        confirmations = {
            \"multiple_faces\": 4, \"multiple_face\": 4,
            \"phone_detected\": 3, \"mobile_phone\": 3, \"cell_phone\": 3,
            \"face_missing\": 5, \"eyes_closed\": 4,
            \"looking_left\": 4, \"looking_right\": 4, \"looking_down\": 5,
            \"head_looking_left\": 4, \"head_looking_right\": 4, \"head_looking_down\": 5,
            \"eye_gaze_left\": 5, \"eye_gaze_right\": 5, \"eye_gaze_down\": 5,
            \"background_speech\": 3, \"candidate_continuity_review\": 5,
        }.get(key, 3)
        if confidence < minimum_confidence or count < confirmations:
            policy = {\"action\": \"observe\", \"severity\": \"none\", \"toast\": False, \"warning\": False, \"violation\": False}
        else:
            stable_count = count - confirmations + 1
            serious_interview = key in {\"multiple_faces\", \"multiple_face\", \"phone_detected\", \"mobile_phone\", \"cell_phone\"}
            violation_now = (stable_count == 3 or stable_count % 12 == 0) if serious_interview else (stable_count == 8 or stable_count % 20 == 0)
            notify_now = stable_count == 1 or violation_now
            policy = {\"action\": \"violation\" if violation_now else \"warning\",
                      \"severity\": \"high\" if serious_interview else \"medium\",
                      \"toast\": notify_now, \"warning\": notify_now, \"violation\": violation_now}
"""
 s=s[:policy_end]+stable+s[policy_end:]
wr(p,s)

# Detector-level conservative temporal settings for 500 ms interview frames.
p='python-api/detectors/eye_detector.py';s=rd(p)
for a,b in [('EAR_CALIBRATION_FRAMES = 3','EAR_CALIBRATION_FRAMES = 8'),('GAZE_CALIBRATION_FRAMES = 3','GAZE_CALIBRATION_FRAMES = 12'),('GAZE_HORIZONTAL_SOFT_DEVIATION = 0.075','GAZE_HORIZONTAL_SOFT_DEVIATION = 0.14'),('GAZE_HORIZONTAL_STRONG_DEVIATION = 0.17','GAZE_HORIZONTAL_STRONG_DEVIATION = 0.25'),('GAZE_DOWN_SOFT_DEVIATION = 0.09','GAZE_DOWN_SOFT_DEVIATION = 0.15'),('GAZE_CONFIRMATION_FRAMES = 1','GAZE_CONFIRMATION_FRAMES = 4'),('EYE_CLOSED_CONFIRMATION_FRAMES = 2','EYE_CLOSED_CONFIRMATION_FRAMES = 4')]:s=s.replace(a,b)
wr(p,s)
p='python-api/detectors/pose_detector.py';s=rd(p)
for a,b in [('YAW_SOFT_THRESHOLD_DEGREES = 18.0','YAW_SOFT_THRESHOLD_DEGREES = 24.0'),('YAW_STRONG_THRESHOLD_DEGREES = 30.0','YAW_STRONG_THRESHOLD_DEGREES = 38.0'),('NEUTRAL_CALIBRATION_FRAMES = 5','NEUTRAL_CALIBRATION_FRAMES = 12'),('DOWN_CONFIRMATION_FRAMES = 2','DOWN_CONFIRMATION_FRAMES = 4'),('ANGLE_SMOOTHING_ALPHA = 0.82','ANGLE_SMOOTHING_ALPHA = 0.65')]:s=s.replace(a,b)
wr(p,s)
p='python-api/detectors/phone_detector.py';s=rd(p).replace('PHONE_CONFIDENCE_THRESHOLD", "0.40"','PHONE_CONFIDENCE_THRESHOLD", "0.65"');wr(p,s)

# Face detector: remove duplicate boxes and require 3 consecutive frames for missing/multiple faces.
p='python-api/detectors/face_detector.py';s=rd(p)
if '_multiple_face_frames' not in s:
 insert='''
_missing_face_frames = 0
_multiple_face_frames = 0
FACE_CONFIRMATION_FRAMES = 3

def _iou(a, b):
    ax1,ay1,ax2,ay2=a; bx1,by1,bx2,by2=b
    ix1,iy1=max(ax1,bx1),max(ay1,by1); ix2,iy2=min(ax2,bx2),min(ay2,by2)
    inter=max(0.0,ix2-ix1)*max(0.0,iy2-iy1)
    union=max(1e-9,(ax2-ax1)*(ay2-ay1)+(bx2-bx1)*(by2-by1)-inter)
    return inter/union

def _unique_detections(detections):
    kept=[]
    for d in sorted(detections,key=lambda x: float(x.score[0]) if x.score else 0.0,reverse=True):
        b=d.location_data.relative_bounding_box
        box=(max(0.0,b.xmin),max(0.0,b.ymin),min(1.0,b.xmin+b.width),min(1.0,b.ymin+b.height))
        area=max(0.0,box[2]-box[0])*max(0.0,box[3]-box[1])
        if area < 0.025: continue
        if not any(_iou(box,k[0]) > 0.45 for k in kept): kept.append((box,d))
    return [d for _,d in kept]
'''
 s=s.replace('def detect_faces(frame):',insert+'\ndef detect_faces(frame):',1)
 s=s.replace('''    try:
        print("[FACE] Checking face")''','''    global _missing_face_frames, _multiple_face_frames
    try:
        print("[FACE] Checking face")''',1)
 s=s.replace('''        if not results.detections:
            return _result(
                True,''','''        detections = _unique_detections(list(results.detections or []))
        if not detections:
            _missing_face_frames += 1
            _multiple_face_frames = 0
            return _result(
                _missing_face_frames >= FACE_CONFIRMATION_FRAMES,''',1)
 s=s.replace('''        count = len(results.detections)
        if count > 1:
            return _result(
                True,''','''        count = len(detections)
        _missing_face_frames = 0
        if count > 1:
            _multiple_face_frames += 1
            return _result(
                _multiple_face_frames >= FACE_CONFIRMATION_FRAMES,''',1)
 s=s.replace('''        return _result(False, 1, "ok", 1.0, "Face monitoring check passed.", None)''','''        _multiple_face_frames = 0
        return _result(False, 1, "ok", 1.0, "Face monitoring check passed.", None)''',1)
wr(p,s)
print('patched live and all detection stability paths')
'@
$py | docker run --rm -i -v "${root}:/workspace" python:3.11-slim python -
if($LASTEXITCODE -ne 0){throw 'Source patch failed'}
docker run --rm -v "${root}:/workspace" -w /workspace python:3.11-slim python -m py_compile backend/routes/assessment_routes.py python-api/detectors/eye_detector.py python-api/detectors/pose_detector.py python-api/detectors/face_detector.py python-api/detectors/phone_detector.py
if($LASTEXITCODE -ne 0){throw 'Python validation failed'}
Push-Location electron-app;try{npx.cmd vite build;if($LASTEXITCODE -ne 0){throw 'Renderer build failed'}}finally{Pop-Location}
$services = @(docker compose config --services)
$detectionService = $services | Where-Object { $_ -match 'python|detection' } | Select-Object -First 1
$rebuildServices = @('backend')
if($detectionService){$rebuildServices += $detectionService}
Write-Host "Rebuilding services: $($rebuildServices -join ', ')" -ForegroundColor Cyan
docker compose up -d --build --force-recreate $rebuildServices
if($LASTEXITCODE -ne 0){throw 'Docker rebuild failed'}
Write-Host 'SUCCESS: interviewer live view and Temporary Interview detection stability installed.' -ForegroundColor Green
Write-Host "Backup: $backup"
