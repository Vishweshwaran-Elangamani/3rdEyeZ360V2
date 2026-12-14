# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : monitoring_socket.py
# Module    : 3rdEyeZ360 Socket Layer
# Purpose   : Provides real-time socket event handling and monitoring operations
#             for connected 3rdEyeZ360 clients.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. connect() - Establishes the requested operation
# 2. disconnect() - Closes the requested operation
# 3. joinexam() - Processes joinexam
# 4. startexam() - Processes startexam
# 5. examinercontrol() - Processes examinercontrol
# 6. broadcastmessage() - Processes broadcastmessage
# 7. reentrydecision() - Processes reentrydecision
# 8. emit_violation_alert() - Processes emit violation alert
# 9. emit_lock_candidate() - Processes emit lock candidate
# 10. emit_assessment_update() - Processes emit assessment update
# 11. emit_exam_event() - Processes emit exam event
# 12. emit_assessment_event() - Processes emit assessment event
# 13. emit_violation_event() - Processes emit violation event
# 14. emit_request_event() - Processes emit request event
# 15. join_exam() - Processes join exam
# 16. start_exam() - Starts exam
# 17. examiner_control() - Processes examiner control
# 18. broadcast_message() - Processes broadcast message
# 19. reentry_decision() - Processes reentry decision
# 20. webrtc_camera_ready() - Processes webrtc camera ready
# 21. webrtc_request_stream() - Processes webrtc request stream
# 22. webrtc_offer() - Processes webrtc offer
# 23. webrtc_answer() - Processes webrtc answer
# 24. webrtc_ice_candidate() - Processes webrtc ice candidate
# 25. webrtc_camera_status() - Processes webrtc camera status
# 26. webrtc_stop_stream() - Processes webrtc stop stream
# --------------------------------------------------------------------
from datetime import date, datetime
import socketio

from config.database import get_db
from middleware.auth import decode_token
from messaging.socket_handlers import register_chat_socket_handlers


sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins="*",
    logger=False,
    engineio_logger=False,
)

connected_users = {}


def _utc_iso() -> str:
    return datetime.utcnow().isoformat()


@sio.event
async def connect(sid, environ, auth):
    token = (auth or {}).get("token", "")
    if not token:
        print("[Socket] Rejected - no token")
        return False

    try:
        user = await decode_token(token)
        connected_users[sid] = user
        user_id = user.get("userid") or user.get("user_id")
        if user_id:
            await sio.enter_room(sid, f"user_{user_id}")
            if user.get("role") in ("Candidate", "TemporaryCandidate"):
                await sio.enter_room(sid, f"candidate_{user_id}")
            elif user.get("role") in ("Examiner", "Interviewer"):
                await sio.enter_room(sid, f"examiner_{user_id}")
            elif user.get("role") == "Admin":
                await sio.enter_room(sid, "admins")
        print(f"[Socket] Connected: {user.get('email')} ({user.get('role')})")
    except Exception as e:
        print(f"[Socket] Auth failed: {e}")
        return False


@sio.event
async def disconnect(sid):
    user = connected_users.pop(sid, {})
    print(f"[Socket] Disconnected: {user.get('email', sid)}")


@sio.event
async def joinexam(sid, data):
    user = connected_users.get(sid)
    if not user:
        return

    examid = (data or {}).get("examid", "")
    if not examid:
        return

    db = get_db()
    await sio.enter_room(sid, f"exam_{examid}_all")

    if user.get("role") in ("Examiner", "Interviewer", "Admin"):
        exam = await db.exams.find_one({"examid": examid})
        if user.get("role") == "Examiner" and (not exam or exam.get("examinerid") != user.get("userid")):
            return

        await sio.enter_room(sid, f"exam_{examid}_examiners")
        print(f"[Socket] Examiner joined exam_{examid}")
        return

    if user.get("role") in ("Candidate", "TemporaryCandidate"):
        assessment = await db.assessments.find_one({
            "examid": examid,
            "candidateid": user.get("userid"),
        })
        if not assessment:
            return

        await sio.enter_room(sid, f"candidate_{user.get('userid')}")
        await sio.emit(
            "candidateupdate",
            {
                "candidateid": user.get("userid"),
                "online": True,
                "timestamp": _utc_iso(),
            },
            room=f"exam_{examid}_examiners",
        )
        print(f"[Socket] Candidate {user.get('userid')} joined exam_{examid}")


@sio.event
async def startexam(sid, data):
    user = connected_users.get(sid)
    if not user or user.get("role") not in ("Examiner", "Interviewer", "Admin"):
        return

    examid = (data or {}).get("examid", "")
    if not examid:
        return

    db = get_db()
    exam = await db.exams.find_one({"examid": examid})
    if not exam:
        return

    if user.get("role") == "Examiner" and exam.get("examinerid") != user.get("userid"):
        return

    await sio.emit(
        "examstarted",
        {
            "examid": examid,
            "timestamp": _utc_iso(),
        },
        room=f"exam_{examid}_all",
    )

    await sio.emit(
        "assessmentupdated",
        {
            "examid": examid,
            "status": "Running",
            "timestamp": _utc_iso(),
        },
        room=f"exam_{examid}_examiners",
    )

    print(f"[Socket] Exam started for exam_{examid}")


@sio.event
async def examinercontrol(sid, data):
    user = connected_users.get(sid)
    if not user or user.get("role") not in ("Examiner", "Interviewer", "Admin"):
        return

    examid = (data or {}).get("examid", "")
    candidateid = (data or {}).get("candidateid", "")
    action = (data or {}).get("action", "")

    if not examid or not candidateid or action not in ("pause", "resume", "terminate"):
        return

    db = get_db()
    exam = await db.exams.find_one({"examid": examid})
    if not exam:
        return

    if user.get("role") == "Examiner" and exam.get("examinerid") != user.get("userid"):
        return

    await sio.emit(
        "controlcommand",
        {"action": action, "examid": examid, "candidateid": candidateid},
        room=f"candidate_{candidateid}",
    )

    await sio.emit(
        "assessmentupdated",
        {
            "examid": examid,
            "candidateid": candidateid,
            "action": action,
            "timestamp": _utc_iso(),
        },
        room=f"exam_{examid}_examiners",
    )

    print(f"[Socket] Control '{action}' sent to candidate_{candidateid} in exam_{examid}")


@sio.event
async def broadcastmessage(sid, data):
    user = connected_users.get(sid)
    if not user or user.get("role") not in ("Examiner", "Interviewer", "Admin"):
        return

    examid = (data or {}).get("examid", "")
    message = (data or {}).get("message", "").strip()

    if not examid or not message:
        return

    db = get_db()
    exam = await db.exams.find_one({"examid": examid})
    if not exam:
        return

    if user.get("role") == "Examiner" and exam.get("examinerid") != user.get("userid"):
        return

    payload = {
        "examid": examid,
        "message": message,
        "from": user.get("name") or user.get("email") or "Examiner",
        "timestamp": _utc_iso(),
    }

    await sio.emit("broadcastmessage", payload, room=f"exam_{examid}_all")
    print(f"[Socket] Broadcast sent in exam_{examid}")


@sio.event
async def reentrydecision(sid, data):
    user = connected_users.get(sid)
    if not user or user.get("role") not in ("Examiner", "Interviewer", "Admin"):
        return

    examid = (data or {}).get("examid", "")
    assessmentid = (data or {}).get("assessmentid", "")
    approved = bool((data or {}).get("approved", False))

    if not examid or not assessmentid:
        return

    db = get_db()
    exam = await db.exams.find_one({"examid": examid})
    if not exam:
        return

    if user.get("role") == "Examiner" and exam.get("examinerid") != user.get("userid"):
        return

    assessment = await db.assessments.find_one({"assessmentid": assessmentid})
    if not assessment:
        return

    candidateid = assessment.get("candidateid")
    if not candidateid:
        return

    await sio.emit(
        "reentrydecision",
        {
            "assessmentid": assessmentid,
            "examid": examid,
            "approved": approved,
            "candidateid": candidateid,
            "timestamp": _utc_iso(),
        },
        room=f"candidate_{candidateid}",
    )

    await sio.emit(
        "assessmentupdated",
        {
            "assessmentid": assessmentid,
            "examid": examid,
            "candidateid": candidateid,
            "approved": approved,
            "timestamp": _utc_iso(),
        },
        room=f"exam_{examid}_examiners",
    )

    print(f"[Socket] Re-entry decision sent for assessment_{assessmentid}")


async def emit_violation_alert(examid, candidateid, violation):
    await sio.emit(
        "violationalert",
        {
            "candidateid": candidateid,
            "violation": violation,
            "timestamp": _utc_iso(),
        },
        room=f"exam_{examid}_examiners",
    )


async def emit_lock_candidate(candidateid, reason=None):
    await sio.emit(
        "youarelocked",
        {
            "locked": True,
            "reason": reason or "Assessment locked due to violations.",
            "timestamp": _utc_iso(),
        },
        room=f"candidate_{candidateid}",
    )


async def emit_assessment_update(examid, payload=None):
    data = {"examid": examid, "timestamp": _utc_iso()}
    if payload and isinstance(payload, dict):
        data.update(payload)

    await sio.emit("assessmentupdated", data, room=f"exam_{examid}_examiners")
async def emit_exam_event(event, exam, examiner_id=None):
    payload = _normalized_socket_payload(exam)
    target_examiner = examiner_id or payload.get("examinerid") or payload.get("examiner_id")
    if target_examiner:
        await sio.emit(event, payload, room=f"examiner_{target_examiner}")
    await sio.emit(event, payload, room="admins")
    exam_id = payload.get("examid")
    if exam_id:
        await sio.emit(event, payload, room=f"exam_{exam_id}_all")

async def emit_assessment_event(event, assessment):
    payload = _normalized_socket_payload(assessment)
    exam_id = payload.get("examid")
    candidate_id = payload.get("candidateid")
    examiner_id = payload.get("examinerid") or payload.get("examiner_id")
    if exam_id:
        await sio.emit(event, payload, room=f"exam_{exam_id}_all")
        await sio.emit(event, payload, room=f"exam_{exam_id}_examiners")
    if candidate_id:
        await sio.emit(event, payload, room=f"candidate_{candidate_id}")
    if examiner_id:
        await sio.emit(event, payload, room=f"examiner_{examiner_id}")
    await sio.emit(event, payload, room="admins")

async def emit_violation_event(event, violation, assessment=None):
    payload = _normalized_socket_payload(violation)
    if assessment:
        payload["assessment"] = _normalized_socket_payload(assessment)
    exam_id = payload.get("examid")
    candidate_id = payload.get("candidateid")
    examiner_id = (assessment or {}).get("examinerid") or (assessment or {}).get("examiner_id")
    if exam_id:
        await sio.emit(event, payload, room=f"exam_{exam_id}_examiners")
    if examiner_id:
        await sio.emit(event, payload, room=f"examiner_{examiner_id}")
    if candidate_id:
        await sio.emit(event, payload, room=f"candidate_{candidate_id}")
    await sio.emit(event, payload, room="admins")


async def emit_interview_assignment_event(event, assignment, candidate=None, interview=None):
    """Push real-time interview assignment updates to the interviewer workspace, candidate, and admins."""
    payload = _json_safe(dict(assignment or {}))
    if candidate is not None:
        payload["candidate"] = _json_safe(dict(candidate))
    if interview is not None:
        payload["interview"] = _json_safe(dict(interview))
    payload["timestamp"] = _utc_iso()

    interviewer_id = payload.get("interviewer_id") or payload.get("interviewerid")
    candidate_id = payload.get("candidate_id") or payload.get("candidateid")

    if interviewer_id:
        await sio.emit(event, payload, room=f"examiner_{interviewer_id}")
    if candidate_id:
        await sio.emit(event, payload, room=f"candidate_{candidate_id}")
    await sio.emit(event, payload, room="admins")

async def emit_request_event(event, request_payload, assessment=None):
    payload = _normalized_socket_payload(request_payload)
    if assessment:
        payload["assessment"] = _normalized_socket_payload(assessment)

    exam_id = payload.get("examid")
    candidate_id = payload.get("candidateid")
    examiner_id = payload.get("examinerid") or payload.get("examiner_id")

    # The examiner dashboard list view is not joined to every exam-specific room.
    # Resolve the exam owner and also deliver request events to the examiner's
    # personal room, which is joined automatically when the socket connects.
    if exam_id and not examiner_id:
        db = get_db()
        exam = await db.exams.find_one(
            {"$or": [{"examid": exam_id}, {"exam_id": exam_id}]},
            {"_id": 0, "examinerid": 1, "examiner_id": 1},
        )
        if exam:
            examiner_id = exam.get("examinerid") or exam.get("examiner_id")

    if exam_id:
        await sio.emit(event, payload, room=f"exam_{exam_id}_examiners")
    if examiner_id:
        await sio.emit(event, payload, room=f"examiner_{examiner_id}")
    if candidate_id:
        await sio.emit(event, payload, room=f"candidate_{candidate_id}")
    await sio.emit(event, payload, room="admins")

# ---------------- Compatibility aliases for renderer event names ----------------

def _json_safe(value):
    """Recursively convert database values into Socket.IO JSON-safe values."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(key): _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_json_safe(item) for item in value]
    return str(value)


def _normalized_socket_payload(data):
    payload = _json_safe(dict(data or {}))
    payload["examid"] = payload.get("examid") or payload.get("exam_id")
    payload["assessmentid"] = payload.get("assessmentid") or payload.get("assessment_id")
    payload["candidateid"] = payload.get("candidateid") or payload.get("candidate_id")
    return payload


@sio.on("join_exam")
async def join_exam(sid, data):
    await joinexam(sid, _normalized_socket_payload(data))


@sio.on("start_exam")
async def start_exam(sid, data):
    await startexam(sid, _normalized_socket_payload(data))


@sio.on("examiner_control")
async def examiner_control(sid, data):
    await examinercontrol(sid, _normalized_socket_payload(data))


@sio.on("broadcast_message")
async def broadcast_message(sid, data):
    await broadcastmessage(sid, _normalized_socket_payload(data))


@sio.on("reentry_decision")
async def reentry_decision(sid, data):
    await reentrydecision(sid, _normalized_socket_payload(data))

# ---------------- WebRTC live-camera signaling ----------------

def _socket_value(data, *keys):
    for key in keys:
        value = (data or {}).get(key)
        if value is not None and value != "":
            return value
    return None


async def _authorize_webrtc(sid, data):
    user = connected_users.get(sid)
    if not user:
        return None, None, None

    examid = _socket_value(data, "examid", "exam_id")
    candidateid = _socket_value(data, "candidateid", "candidate_id")
    if not examid or not candidateid:
        return None, None, None

    db = get_db()
    exam = await db.exams.find_one({
        "$or": [{"examid": examid}, {"exam_id": examid}]
    })
    assessment = await db.assessments.find_one({
        "$and": [
            {"$or": [{"examid": examid}, {"exam_id": examid}]},
            {"$or": [
                {"candidateid": candidateid},
                {"candidate_id": candidateid},
            ]},
        ]
    })
    if not exam or not assessment:
        return None, None, None

    role = user.get("role")
    userid = user.get("userid") or user.get("user_id")
    examinerid = exam.get("examinerid") or exam.get("examiner_id")

    if role in ("Candidate", "TemporaryCandidate") and str(userid) != str(candidateid):
        return None, None, None
    if role in ("Examiner", "Interviewer") and str(userid) != str(examinerid):
        return None, None, None
    if role not in ("Candidate", "TemporaryCandidate", "Examiner", "Interviewer", "Admin"):
        return None, None, None

    return user, examid, candidateid


@sio.on("webrtc_camera_ready")
async def webrtc_camera_ready(sid, data):
    user, examid, candidateid = await _authorize_webrtc(
        sid,
        data,
    )

    if not user or user.get("role") not in ("Candidate", "TemporaryCandidate"):
        return

    await sio.enter_room(
        sid,
        f"candidate_{candidateid}",
    )

    await sio.enter_room(
        sid,
        f"exam_{examid}_all",
    )

    payload = dict(data or {})

    payload.update(
        {
            "examid": examid,
            "candidateid": candidateid,
            "status": (
                "ready"
                if payload.get("camera")
                else "closed"
            ),
            "timestamp": _utc_iso(),
        }
    )

    await sio.emit(
        "webrtc_camera_ready",
        payload,
        room=f"exam_{examid}_examiners",
    )

    await sio.emit(
        "webrtc_camera_status",
        payload,
        room=f"exam_{examid}_examiners",
    )


@sio.on("webrtc_request_stream")
async def webrtc_request_stream(sid, data):
    user, examid, candidateid = await _authorize_webrtc(sid, data)
    if not user or user.get("role") not in ("Examiner", "Interviewer", "Admin"):
        return

    await sio.enter_room(sid, f"exam_{examid}_examiners")
    payload = dict(data or {})
    payload.update({
        "examid": examid,
        "candidateid": candidateid,
        "examinerid": user.get("userid") or user.get("user_id"),
    })
    await sio.emit(
        "webrtc_request_stream",
        payload,
        room=f"candidate_{candidateid}",
    )


@sio.on("webrtc_offer")
async def webrtc_offer(sid, data):
    user, examid, candidateid = await _authorize_webrtc(sid, data)
    if not user or user.get("role") not in ("Candidate", "TemporaryCandidate"):
        return

    payload = dict(data or {})
    payload.update({"examid": examid, "candidateid": candidateid})
    await sio.emit(
        "webrtc_offer",
        payload,
        room=f"exam_{examid}_examiners",
    )


@sio.on("webrtc_answer")
async def webrtc_answer(sid, data):
    user, examid, candidateid = await _authorize_webrtc(sid, data)
    if not user or user.get("role") not in ("Examiner", "Interviewer", "Admin"):
        return

    payload = dict(data or {})
    payload.update({
        "examid": examid,
        "candidateid": candidateid,
        "examinerid": user.get("userid") or user.get("user_id"),
    })
    await sio.emit(
        "webrtc_answer",
        payload,
        room=f"candidate_{candidateid}",
    )


@sio.on("webrtc_ice_candidate")
async def webrtc_ice_candidate(sid, data):
    user, examid, candidateid = await _authorize_webrtc(sid, data)
    if not user:
        return

    payload = dict(data or {})
    payload.update({"examid": examid, "candidateid": candidateid})
    target = payload.get("target")

    if user.get("role") in ("Candidate", "TemporaryCandidate") and target == "examiner":
        await sio.emit(
            "webrtc_ice_candidate",
            payload,
            room=f"exam_{examid}_examiners",
        )
    elif user.get("role") in ("Examiner", "Interviewer", "Admin") and target == "candidate":
        payload["examinerid"] = user.get("userid") or user.get("user_id")
        await sio.emit(
            "webrtc_ice_candidate",
            payload,
            room=f"candidate_{candidateid}",
        )


@sio.on("webrtc_camera_status")
async def webrtc_camera_status(sid, data):
    user, examid, candidateid = await _authorize_webrtc(sid, data)
    if not user or user.get("role") not in ("Candidate", "TemporaryCandidate"):
        return

    payload = dict(data or {})
    payload.update({
        "examid": examid,
        "candidateid": candidateid,
        "timestamp": _utc_iso(),
    })
    await sio.emit(
        "webrtc_camera_status",
        payload,
        room=f"exam_{examid}_examiners",
    )


@sio.on("webrtc_stop_stream")
async def webrtc_stop_stream(sid, data):
    user, examid, candidateid = await _authorize_webrtc(sid, data)
    if not user or user.get("role") not in ("Examiner", "Interviewer", "Admin"):
        return

    payload = dict(data or {})
    payload.update({
        "examid": examid,
        "candidateid": candidateid,
        "examinerid": user.get("userid") or user.get("user_id"),
    })
    await sio.emit(
        "webrtc_stop_stream",
        payload,
        room=f"candidate_{candidateid}",
    )

# ---------------------------------------------------------
# Kafka-backed assessment messaging
# ---------------------------------------------------------
register_chat_socket_handlers(
    sio=sio,
    get_db=get_db,
    connected_users=connected_users,
)

 
 
# ============================================================
# INTERVIEW SOCKET SUPPORT
# Isolated from normal examination monitoring.
# ============================================================
 
async def _authorize_interview_socket(sid, data):
    user = connected_users.get(sid)
    if not user:
        return None, None
 
    assignment_id = (data or {}).get("assignment_id")
    if not assignment_id:
        return None, None
 
    db = get_db()
    assignment = await db.interview_assignments.find_one({
        "assignment_id": assignment_id
    })
 
    if not assignment:
        return None, None
 
    role = user.get("role")
    user_id = user.get("userid") or user.get("user_id")
 
    if role == "TemporaryCandidate":
        if str(user_id) != str(assignment.get("candidate_id")):
            return None, None
 
    elif role == "Interviewer":
        if str(user_id) != str(assignment.get("interviewer_id")):
            return None, None
 
    elif role != "Admin":
        return None, None
 
    return user, assignment
 
 
@sio.on("join_interview")
async def join_interview(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
    if not user:
        return {"success": False, "error": "Unauthorized"}
 
    assignment_id = assignment["assignment_id"]
    role = user.get("role")
 
    if role == "TemporaryCandidate":
        room = f"interview_{assignment_id}_candidate"
        await sio.enter_room(sid, room)
 
        # RECOVERY: The interviewer may have started before
        # the candidate joined. Restore the live state on joining.
        current_status = str(
            assignment.get("interview_status", "ASSIGNED")
        ).upper()
 
        if current_status == "STARTED":
            await sio.emit(
                "interview_started",
                {
                    "assignment_id": assignment_id,
                    "interview_status": "STARTED",
                    "timestamp": _utc_iso(),
                    "recovered": True,
                },
                room=sid,
            )
 
        elif current_status == "PAUSED":
            await sio.emit(
                "interview_control_command",
                {
                    "assignment_id": assignment_id,
                    "action": "pause",
                    "timestamp": _utc_iso(),
                    "recovered": True,
                },
                room=sid,
            )
 
        elif current_status == "COMPLETED":
            await sio.emit(
                "interview_control_command",
                {
                    "assignment_id": assignment_id,
                    "action": "terminate",
                    "timestamp": _utc_iso(),
                    "recovered": True,
                },
                room=sid,
            )
 
    elif role in ("Interviewer", "Admin"):
        await sio.enter_room(
            sid,
            f"interview_{assignment_id}_interviewer",
        )
 
        await sio.emit(
            "interview_presence",
            {
                "assignment_id": assignment_id,
                "role": role,
                "online": True,
                "timestamp": _utc_iso(),
            },
            room=f"interview_{assignment_id}_interviewer",
        )
 
    return {"success": True, "assignment_id": assignment_id}
 
@sio.on("start_interview")
async def start_interview(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
 
    if not user:
        print(f"[Interview] START REJECTED: unauthorized socket={sid}, data={data}")
        return {"success": False, "error": "Interview authorization failed. Please reload and reconnect."}
 
    if user.get("role") not in ("Interviewer", "Admin"):
        print(f"[Interview] START REJECTED: role={user.get('role')}")
        return {"success": False, "error": "Only the assigned interviewer can start this interview."}
 
    db = get_db()
    assignment_id = assignment["assignment_id"]
 
    result = await db.interview_assignments.update_one(
        {"assignment_id": assignment_id},
        {"$set": {
            "interview_status": "STARTED",
            "started_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
        }},
    )
 
    payload = {
        "assignment_id": assignment_id,
        "interview_status": "STARTED",
        "timestamp": _utc_iso(),
    }
 
    candidate_room = f"interview_{assignment_id}_candidate"
 
    await sio.emit(
        "interview_started",
        payload,
        room=candidate_room,
    )
 
    await sio.emit(
        "interview_status_updated",
        payload,
        room=f"interview_{assignment_id}_interviewer",
    )

    interviewer_id = assignment.get("interviewer_id")
    if interviewer_id:
        await sio.emit(
            "interview_assignment_updated",
            {
                "assignment_id": assignment_id,
                "interview_id": assignment.get("interview_id"),
                "candidate_id": assignment.get("candidate_id"),
                "interviewer_id": interviewer_id,
                "interview_status": "STARTED",
                "timestamp": _utc_iso(),
            },
            room=f"examiner_{interviewer_id}",
        )
 
    print(
        f"[Interview] START ACCEPTED: assignment={assignment_id}, "
        f"interviewer={user.get('user_id')}"
    )
 
    return {
        "success": True,
        "assignment_id": assignment_id,
        "interview_status": "STARTED",
        "message": "Interview start event accepted.",
    }
 
@sio.on("interview_control")
async def interview_control(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
 
    if not user or user.get("role") not in ("Interviewer", "Admin"):
        return
 
    action = (data or {}).get("action")
    if action not in ("pause", "resume", "terminate"):
        return
 
    assignment_id = assignment["assignment_id"]
    next_status = {"pause": "PAUSED", "resume": "STARTED", "terminate": "COMPLETED"}[action]
    status_update = {"interview_status": next_status, "updated_at": datetime.utcnow()}
    if action == "terminate":
        status_update["completed_at"] = datetime.utcnow()
    await get_db().interview_assignments.update_one(
        {"assignment_id": assignment_id},
        {"$set": status_update},
    )
 
    await sio.emit(
        "interview_control_command",
        {
            "assignment_id": assignment_id,
            "action": action,
            "timestamp": _utc_iso(),
        },
        room=f"interview_{assignment_id}_candidate",
    )

    interviewer_id = assignment.get("interviewer_id")
    if interviewer_id:
        await sio.emit(
            "interview_assignment_updated",
            {
                "assignment_id": assignment_id,
                "interview_id": assignment.get("interview_id"),
                "candidate_id": assignment.get("candidate_id"),
                "interviewer_id": interviewer_id,
                "interview_status": next_status,
                "timestamp": _utc_iso(),
            },
            room=f"examiner_{interviewer_id}",
        )
 
 
@sio.on("interview_camera_ready")
async def interview_camera_ready(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
 
    if not user or user.get("role") != "TemporaryCandidate":
        return
 
    assignment_id = assignment["assignment_id"]
 
    await sio.enter_room(sid, f"interview_{assignment_id}_candidate")
 
    payload = dict(data or {})
    payload.update({
        "assignment_id": assignment_id,
        "candidate_id": assignment["candidate_id"],
        "status": "ready" if payload.get("camera") else "closed",
        "timestamp": _utc_iso(),
    })
 
    await sio.emit(
        "interview_camera_ready",
        payload,
        room=f"interview_{assignment_id}_interviewer",
    )
 
 
@sio.on("interview_webrtc_request")
async def interview_webrtc_request(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
 
    if not user or user.get("role") not in ("Interviewer", "Admin"):
        return
 
    assignment_id = assignment["assignment_id"]
 
    await sio.enter_room(sid, f"interview_{assignment_id}_interviewer")
 
    await sio.emit(
        "interview_webrtc_request",
        {"assignment_id": assignment_id},
        room=f"interview_{assignment_id}_candidate",
    )
 
 
@sio.on("interview_violation")
async def interview_violation(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
    if not user or user.get("role") != "TemporaryCandidate":
        return

    assignment_id = assignment["assignment_id"]
    payload = data or {}
    violation_type = str(payload.get("type") or "INTERVIEW_EVENT")[:80]
    message = str(payload.get("message") or "Interview monitoring event")[:500]

    event_time = _utc_iso()
    event = {
        "violation_id": f"{assignment_id}-{int(datetime.utcnow().timestamp() * 1000)}",
        "assignment_id": assignment_id,
        "candidate_id": assignment.get("candidate_id"),
        "type": violation_type,
        "message": message,
        "timestamp": event_time,
        "status": "NEW",
    }

    db = get_db()
    await db.interview_assignments.update_one(
        {"assignment_id": assignment_id},
        {"$push": {"interview_violations": {"$each": [event], "$slice": -300}}},
    )
    await sio.emit(
        "interview_violation_alert",
        {"assignment_id": assignment_id, "violation": event},
        room=f"interview_{assignment_id}_interviewer",
    )

@sio.on("interview_webrtc_offer")
async def interview_webrtc_offer(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
 
    if not user or user.get("role") != "TemporaryCandidate":
        return
 
    assignment_id = assignment["assignment_id"]
    payload = dict(data or {})
    payload["assignment_id"] = assignment_id
 
    await sio.emit(
        "interview_webrtc_offer",
        payload,
        room=f"interview_{assignment_id}_interviewer",
    )
 
 
@sio.on("interview_webrtc_answer")
async def interview_webrtc_answer(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
 
    if not user or user.get("role") not in ("Interviewer", "Admin"):
        return
 
    assignment_id = assignment["assignment_id"]
    payload = dict(data or {})
    payload["assignment_id"] = assignment_id
 
    await sio.emit(
        "interview_webrtc_answer",
        payload,
        room=f"interview_{assignment_id}_candidate",
    )
 
 
@sio.on("interview_webrtc_ice")
async def interview_webrtc_ice(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
 
    if not user:
        return
 
    assignment_id = assignment["assignment_id"]
    payload = dict(data or {})
    payload["assignment_id"] = assignment_id
 
    if user.get("role") == "TemporaryCandidate":
        target = f"interview_{assignment_id}_interviewer"
    else:
        target = f"interview_{assignment_id}_candidate"
 
    await sio.emit("interview_webrtc_ice", payload, room=target)
 

 
 
# ============================================================




# NATIVE_INTERVIEW_MEDIA_V1: separate authenticated signaling channel.
async def _native_participant(sid, data):
    user, assignment = await _authorize_interview_socket(sid, data)
    if not user or user.get("role") not in {"TemporaryCandidate", "Interviewer"}:
        return None, None, None
    db = get_db()
    interview = await db.interviews.find_one({"interview_id": assignment["interview_id"]})
    if not interview or interview.get("interview_mode") != "NATIVE_LIVE":
        return None, None, None
    role = "candidate" if user["role"] == "TemporaryCandidate" else "interviewer"
    return assignment, role, f"native_{assignment['assignment_id']}_{role}"

@sio.on("native_call_join")
async def native_call_join(sid, data):
    assignment, role, room = await _native_participant(sid, data)
    if not assignment: return {"success": False}
    await sio.enter_room(sid, room)
    if role == "candidate":
        restrictions = assignment.get("native_media_restrictions") or {}
        for media in ("audio", "video"):
            await sio.emit("native_call_control", {"assignment_id": assignment["assignment_id"], "media": media, "enabled": not restrictions.get(media, False)}, room=sid)
    return {"success": True}

async def _native_relay(sid, data, event, sender):
    assignment, role, room = await _native_participant(sid, data)
    if not assignment or role != sender: return
    payload = {"assignment_id": assignment["assignment_id"]}
    if event in {"native_call_offer", "native_call_answer"}:
        description = (data or {}).get("description")
        if not isinstance(description, dict) or len(str(description)) > 100000: return
        payload["description"] = description
    elif event == "native_call_ice":
        candidate = (data or {}).get("candidate")
        if not isinstance(candidate, dict) or len(str(candidate)) > 5000: return
        payload["candidate"] = candidate
    elif event == "native_call_state":
        payload.update({"audio": (data or {}).get("audio") is True, "video": (data or {}).get("video") is True})
    target = "interviewer" if role == "candidate" else "candidate"
    await sio.emit(event, payload, room=f"native_{assignment['assignment_id']}_{target}")

@sio.on("native_call_ready")
async def native_call_ready(sid, data):
    assignment, role, _ = await _native_participant(sid, data)
    if assignment and role == "interviewer":
        await sio.emit("native_call_ready", {"assignment_id": assignment["assignment_id"]}, room=f"native_{assignment['assignment_id']}_candidate")

@sio.on("native_call_offer")
async def native_call_offer(sid, data):
    await _native_relay(sid, data, "native_call_offer", "candidate")

@sio.on("native_call_answer")
async def native_call_answer(sid, data):
    await _native_relay(sid, data, "native_call_answer", "interviewer")

@sio.on("native_call_ice")
async def native_call_ice(sid, data):
    assignment, role, _ = await _native_participant(sid, data)
    if assignment: await _native_relay(sid, data, "native_call_ice", role)

@sio.on("native_call_state")
async def native_call_state(sid, data):
    await _native_relay(sid, data, "native_call_state", "candidate")

@sio.on("native_call_control")
async def native_call_control(sid, data):
    assignment, role, _ = await _native_participant(sid, data)
    if not assignment or role != "interviewer": return
    media = (data or {}).get("media")
    enabled = (data or {}).get("enabled")
    if media not in {"video", "audio"} or not isinstance(enabled, bool): return
    db = get_db()
    await db.interview_assignments.update_one({"_id": assignment["_id"]}, {"$set": {f"native_media_restrictions.{media}": not enabled}})
    await sio.emit("native_call_control", {"assignment_id": assignment["assignment_id"], "media": media, "enabled": enabled}, room=f"native_{assignment['assignment_id']}_candidate")
