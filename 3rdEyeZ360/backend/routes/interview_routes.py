import base64
from datetime import datetime, timedelta, timezone
from math import radians, sin, cos, asin, sqrt
from bson import ObjectId
from pymongo.errors import DuplicateKeyError
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from config.database import get_db
from middleware.auth import require_role
from models.interview import (
    InterviewCreate,
    CandidateAssignmentRequest,
    SessionSelection,
    ProfilePictureValidation,
    InterviewStatusUpdate,
)
from sockets.monitoring_socket import emit_exam_event, emit_interview_assignment_event
from utils.id_generator import generate_custom_id

router = APIRouter(prefix="/api/interviews", tags=["Interviews"])

ALL_PROJECTS_ID = "ALL"
ALL_PROJECTS_NAME = "All Projects"


def now():
    return datetime.now(timezone.utc)


def utc_naive_now():
    return datetime.utcnow()


def to_naive_utc(value):
    if not isinstance(value, datetime):
        return None
    if value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def clean(d):
    if not d:
        return d
    d = dict(d)
    d.pop("_id", None)
    return d


async def _emit_assignment_update(db, assignment_id: str, event: str = "interview_assignment_updated"):
    assignment = await db.interview_assignments.find_one({"assignment_id": assignment_id})
    if not assignment:
        return
    candidate = await db.users.find_one({"user_id": assignment.get("candidate_id")})
    interview = await db.interviews.find_one({"interview_id": assignment.get("interview_id")})
    await emit_interview_assignment_event(
        event,
        clean(assignment),
        candidate=clean(candidate) if candidate else None,
        interview=clean(interview) if interview else None,
    )


async def owned_assignment(db, assignment_id, user, interviewer=False):
    a = await db.interview_assignments.find_one({"assignment_id": assignment_id})
    if not a:
        raise HTTPException(404, "Interview assignment not found")
    field = "interviewer_id" if interviewer else "candidate_id"
    if a.get(field) != user["user_id"]:
        raise HTTPException(403, "This interview is not assigned to you")
    return a


async def _resolve_interview_project(db, project_id_raw: str, interviewer_id: str) -> tuple[str, str, bool]:
    project_id = str(project_id_raw or "").strip()
    if not project_id:
        raise HTTPException(400, "Select Project is required")
    if project_id.upper() == ALL_PROJECTS_ID:
        return ALL_PROJECTS_ID, ALL_PROJECTS_NAME, True
    project = await db.projects.find_one(
        {
            "$and": [
                {"$or": [{"project_id": project_id}, {"projectid": project_id}]},
                {"is_active": True},
                {"is_deleted": {"$ne": True}},
            ]
        }
    )
    if not project:
        raise HTTPException(404, "Selected project was not found")
    interviewer_mapping = await db.project_user_mappings.find_one(
        {
            "project_id": project_id,
            "user_id": str(interviewer_id),
            "role": "Interviewer",
            "is_active": True,
        }
    )
    if not interviewer_mapping:
        raise HTTPException(403, "You are not mapped to the selected project")
    project_name = project.get("project_name") or project.get("projectname") or ""
    return project_id, project_name, False


@router.post("")
async def create_interview(data: InterviewCreate, user=Depends(require_role("Interviewer"))):
    db = get_db()
    iid = await generate_custom_id("interviews", "interview_id", "INT", 6)
    doc = {
        "interview_id": iid,
        "name": data.name.strip(),
        "description": data.description,
        "site_link": str(data.site_link) if data.site_link else "",
        "session_type": data.session_type,
        "duration_minutes": data.duration_minutes,
        "instructions": data.instructions,
        "interviewer_id": user["user_id"],
        "status": "PUBLISHED",
        "created_at": now(),
        "updated_at": now(),
    }
    await db.interviews.insert_one(doc)
    sessions = []
    for item in data.sessions:
        sid = await generate_custom_id("interview_sessions", "session_id", "ISES", 7)
        s = {
            "session_id": sid,
            "interview_id": iid,
            "start_at": item.start_at,
            "end_at": item.end_at,
            "capacity": item.capacity,
            "reserved_count": 0,
            "status": "AVAILABLE",
        }
        await db.interview_sessions.insert_one(s)
        sessions.append(clean(s))
    return {"interview": clean(doc), "sessions": sessions}


@router.get("/mine")
async def my_interviews(user=Depends(require_role("Interviewer"))):
    db = get_db()
    rows = await db.interviews.find({"interviewer_id": user["user_id"]}).sort("created_at", -1).to_list(500)
    project_ids = list(
        dict.fromkeys(
            [
                str(r.get("project_id") or "").strip()
                for r in rows
                if r.get("project_id") and str(r.get("project_id")).upper() != ALL_PROJECTS_ID
            ]
        )
    )
    project_names = {}
    if project_ids:
        project_docs = await db.projects.find(
            {"$or": [{"project_id": {"$in": project_ids}}, {"projectid": {"$in": project_ids}}]}
        ).to_list(None)
        for p in project_docs:
            pid = str(p.get("project_id") or p.get("projectid") or "")
            if pid:
                project_names[pid] = p.get("project_name") or p.get("projectname") or ""
    out = []
    for row in rows:
        iid = row["interview_id"]
        row = clean(row)
        pid = str(row.get("project_id") or "").strip()
        if pid.upper() == ALL_PROJECTS_ID:
            row["project_name"] = ALL_PROJECTS_NAME
            row["is_global"] = True
        elif pid and not row.get("project_name"):
            row["project_name"] = project_names.get(pid, "")
        row["candidate_count"] = await db.interview_assignments.count_documents({"interview_id": iid})
        row["setup_completed_count"] = await db.interview_assignments.count_documents(
            {"interview_id": iid, "profile_setup_status": "COMPLETED"}
        )
        out.append(row)
    return out


@router.post("/{interview_id}/assign")
async def assign(interview_id: str, data: CandidateAssignmentRequest, user=Depends(require_role("Interviewer"))):
    db = get_db()
    interview = await db.interviews.find_one({"interview_id": interview_id, "interviewer_id": user["user_id"]})
    if not interview:
        raise HTTPException(404, "Interview not found")

    unique_ids = list(dict.fromkeys([str(cid).strip() for cid in data.candidate_ids if str(cid).strip()]))
    if not unique_ids:
        raise HTTPException(400, "Select one temporary candidate")
    if len(unique_ids) > 1:
        raise HTTPException(400, "Each interview can only be assigned to one candidate")

    existing_count = await db.interview_assignments.count_documents({"interview_id": interview_id})
    if existing_count >= 1:
        raise HTTPException(
            409,
            "This interview already has a candidate assigned. Each interview can only be assigned to one candidate.",
        )

    interview_project_id = str(interview.get("project_id") or "").strip()
    is_global_interview = interview_project_id.upper() == ALL_PROJECTS_ID or bool(interview.get("is_global", False))
    if interview_project_id and not is_global_interview:
        eligible_rows = await db.project_user_mappings.find(
            {
                "project_id": interview_project_id,
                "role": "TemporaryCandidate",
                "is_active": True,
                "user_id": {"$in": unique_ids},
            }
        ).to_list(None)
        eligible_ids = {str(row.get("user_id") or "") for row in eligible_rows}
        ineligible_ids = [cid for cid in unique_ids if cid not in eligible_ids]
        if ineligible_ids:
            project_label = interview.get("project_name") or interview_project_id
            raise HTTPException(
                400,
                f"Temporary candidate(s) are not mapped to project {project_label}: " + ", ".join(ineligible_ids),
            )

    created = []
    for cid in unique_ids:
        candidate = await db.users.find_one({"user_id": cid, "role": "TemporaryCandidate", "status": "Active"})
        if not candidate:
            raise HTTPException(400, f"Invalid temporary candidate: {cid}")
        if await db.interview_assignments.find_one({"interview_id": interview_id, "candidate_id": cid}):
            continue
        aid = await generate_custom_id("interview_assignments", "assignment_id", "IASN", 7)
        doc = {
            "assignment_id": aid,
            "interview_id": interview_id,
            "project_id": interview_project_id or None,
            "project_name": interview.get("project_name") or (ALL_PROJECTS_NAME if is_global_interview else ""),
            "is_global": is_global_interview,
            "interviewer_id": user["user_id"],
            "candidate_id": cid,
            "profile_setup_status": "PENDING",
            "profile_picture_url": "",
            "selected_session_id": None,
            "interview_status": "ASSIGNED",
            "admission_status": "WAITING_FOR_START",
            "admission_generation": 0,
            "created_at": now(),
            "updated_at": now(),
        }
        await db.interview_assignments.insert_one(doc)
        await _emit_assignment_update(db, aid, "interview_assignment_created")
        created.append(clean(doc))
    return {"created": created, "count": len(created)}


@router.get("/{interview_id}/candidates")
async def candidates(interview_id: str, user=Depends(require_role("Interviewer"))):
    db = get_db()
    interview = await db.interviews.find_one({"interview_id": interview_id, "interviewer_id": user["user_id"]})
    if not interview:
        raise HTTPException(404, "Interview not found")
    rows = await db.interview_assignments.find({"interview_id": interview_id}).to_list(500)
    out = []
    for a in rows:
        c = await db.users.find_one({"user_id": a["candidate_id"]})
        a = clean(a)
        a["candidate"] = clean(c)
        out.append(a)
    return out


@router.get("/schedule/today")
async def today(user=Depends(require_role("Interviewer"))):
    db = get_db()
    start = now().replace(hour=0, minute=0, second=0, microsecond=0)
    end = start.replace(hour=23, minute=59, second=59)
    rows = (
        await db.interview_assignments.find(
            {"interviewer_id": user["user_id"], "scheduled_start_at": {"$gte": start, "$lte": end}}
        )
        .sort("scheduled_start_at", 1)
        .to_list(500)
    )
    out = []
    for a in rows:
        a = clean(a)
        a["candidate"] = clean(await db.users.find_one({"user_id": a["candidate_id"]}))
        a["interview"] = clean(await db.interviews.find_one({"interview_id": a["interview_id"]}))
        out.append(a)
    return out


@router.get("/candidate/mine")
async def candidate_mine(user=Depends(require_role("TemporaryCandidate"))):
    db = get_db()
    rows = await db.interview_assignments.find({"candidate_id": user["user_id"]}).sort("created_at", -1).to_list(100)
    out = []
    for a in rows:
        a = clean(a)
        a["interview"] = clean(await db.interviews.find_one({"interview_id": a["interview_id"]}))
        a["sessions"] = [
            clean(x)
            for x in await db.interview_sessions.find(
                {
                    "interview_id": a["interview_id"],
                    "status": "AVAILABLE",
                    "$expr": {"$lt": [{"$ifNull": ["$reserved_count", 0]}, {"$ifNull": ["$capacity", 1]}]},
                    "$or": [
                        {"assignment_id": a["assignment_id"]},
                        {"candidate_id": user["user_id"]},
                        {"assignment_id": {"$exists": False}, "candidate_id": {"$exists": False}},
                    ],
                }
            )
            .sort("start_at", 1)
            .to_list(100)
        ]
        out.append(a)
    return out


@router.post("/assignments/{assignment_id}/profile")
async def save_profile(
    assignment_id: str,
    payload: dict,
    user=Depends(require_role("TemporaryCandidate")),
):
    db = get_db()
    await owned_assignment(db, assignment_id, user)

    image_url = str(payload.get("image_url") or "").strip()
    valid = bool(payload.get("valid", False))
    try:
        face_count = int(payload.get("face_count", 0))
    except (TypeError, ValueError):
        face_count = 0

    if not image_url or not valid or face_count != 1:
        raise HTTPException(400, "A clear image containing exactly one face is required")

    dob_raw = str(payload.get("date_of_birth") or "").strip()
    if not dob_raw:
        raise HTTPException(400, "Date of birth is required")
    try:
        dob_dt = datetime.strptime(dob_raw, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(400, "Date of birth must be a valid YYYY-MM-DD date")
    today_date = now().date()
    if dob_dt >= today_date or dob_dt.year < 1900:
        raise HTTPException(400, "Please enter a valid date of birth in the past")

    validation_doc = {
        "image_url": image_url,
        "valid": valid,
        "face_count": face_count,
        "issues": payload.get("issues") or [],
        "suggestions": payload.get("suggestions") or [],
    }
    await db.interview_assignments.update_one(
        {"assignment_id": assignment_id},
        {
            "$set": {
                "profile_picture_url": image_url,
                "profile_validation": validation_doc,
                "date_of_birth": dob_raw,
                "profile_setup_status": "PICTURE_VALIDATED",
                "updated_at": now(),
            }
        },
    )
    await db.users.update_one(
        {"user_id": user["user_id"]},
        {"$set": {"date_of_birth": dob_raw}},
    )
    await _emit_assignment_update(db, assignment_id, "interview_assignment_updated")
    return {"message": "Profile picture and date of birth accepted", "date_of_birth": dob_raw}


@router.post("/assignments/{assignment_id}/session")
async def choose_session(
    assignment_id: str,
    data: SessionSelection,
    user=Depends(require_role("TemporaryCandidate")),
):
    db = get_db()
    a = await owned_assignment(db, assignment_id, user)
    if a.get("selected_session_id"):
        raise HTTPException(409, "Your interview session is already fixed")
    if not a.get("date_of_birth"):
        raise HTTPException(400, "Date of birth is required before selecting a session")
    if not a.get("has_resume"):
        raise HTTPException(400, "A PDF resume is required before completing profile setup")
    session = await db.interview_sessions.find_one_and_update(
        {
            "session_id": data.session_id,
            "interview_id": a["interview_id"],
            "status": "AVAILABLE",
            "$expr": {"$lt": [{"$ifNull": ["$reserved_count", 0]}, {"$ifNull": ["$capacity", 1]}]},
            "$or": [
                {"assignment_id": a["assignment_id"]},
                {"candidate_id": user["user_id"]},
                {"assignment_id": {"$exists": False}, "candidate_id": {"$exists": False}},
            ],
        },
        {"$inc": {"reserved_count": 1}},
        return_document=True,
    )
    if not session:
        raise HTTPException(409, "The selected session is no longer available")
    await db.interview_assignments.update_one(
        {"assignment_id": assignment_id, "selected_session_id": None},
        {
            "$set": {
                "selected_session_id": data.session_id,
                "scheduled_start_at": session["start_at"],
                "scheduled_end_at": session["end_at"],
                "profile_setup_status": "COMPLETED",
                "interview_status": "SCHEDULED",
                "updated_at": now(),
            }
        },
    )
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"profile_setup_status": "COMPLETED"}})
    await _emit_assignment_update(db, assignment_id, "interview_assignment_updated")
    return {"message": "Setup completed. Your session is fixed.", "session": clean(session)}




# CANDIDATE_RESUME_UPLOAD_V1
ALLOWED_RESUME_EXTENSIONS = {".pdf"}
MAX_RESUME_BYTES = 5 * 1024 * 1024  # 5 MB


@router.post("/assignments/{assignment_id}/resume")
async def upload_interview_resume(
    assignment_id: str,
    file: UploadFile = File(...),
    user=Depends(require_role("TemporaryCandidate")),
):
    db = get_db()
    await owned_assignment(db, assignment_id, user)

    filename = str(file.filename or "resume.pdf").strip()
    ext = ("." + filename.rsplit(".", 1)[-1].lower()) if "." in filename else ""
    if ext not in ALLOWED_RESUME_EXTENSIONS:
        raise HTTPException(
            400,
            "Only PDF files (.pdf) are allowed for resume upload.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(400, "Uploaded resume file is empty.")
    if len(raw_bytes) > MAX_RESUME_BYTES:
        raise HTTPException(400, "Resume file is too large. Maximum allowed size is 5 MB.")
    if not raw_bytes.startswith(b"%PDF"):
        raise HTTPException(
            400,
            "Invalid PDF file. Please upload a valid PDF document.",
        )

    content_type = "application/pdf"

    encoded = base64.b64encode(raw_bytes).decode("ascii")
    data_url = f"data:{content_type};base64,{encoded}"
    uploaded_at = now()

    await db.interview_resumes.update_one(
        {"assignment_id": assignment_id},
        {
            "$set": {
                "assignment_id": assignment_id,
                "candidate_id": user["user_id"],
                "filename": filename,
                "content_type": content_type,
                "size_bytes": len(raw_bytes),
                "data_url": data_url,
                "uploaded_at": uploaded_at,
                "updated_at": uploaded_at,
            }
        },
        upsert=True,
    )

    await db.interview_assignments.update_one(
        {"assignment_id": assignment_id},
        {
            "$set": {
                "has_resume": True,
                "resume_filename": filename,
                "resume_content_type": content_type,
                "resume_size_bytes": len(raw_bytes),
                "resume_uploaded_at": uploaded_at,
                "updated_at": uploaded_at,
            }
        },
    )
    await _emit_assignment_update(db, assignment_id, "interview_assignment_updated")

    return {
        "message": "Resume uploaded successfully",
        "resume": {
            "filename": filename,
            "content_type": content_type,
            "size_bytes": len(raw_bytes),
            "uploaded_at": uploaded_at,
        },
    }


@router.get("/assignments/{assignment_id}/resume")
async def get_interview_resume(
    assignment_id: str,
    user=Depends(require_role("TemporaryCandidate", "Interviewer", "Admin")),
):
    db = get_db()
    assignment = await db.interview_assignments.find_one({"assignment_id": assignment_id})
    if not assignment:
        raise HTTPException(404, "Interview assignment not found")

    uid = str(user.get("user_id") or user.get("userid") or "")
    role = str(user.get("role") or "")
    if role == "TemporaryCandidate" and uid != str(assignment.get("candidate_id")):
        raise HTTPException(403, "Access denied")
    if role == "Interviewer" and uid != str(assignment.get("interviewer_id")):
        raise HTTPException(403, "Access denied")

    doc = await db.interview_resumes.find_one({"assignment_id": assignment_id})
    if not doc:
        raise HTTPException(404, "No resume has been uploaded for this candidate")

    return clean(doc)


# INTERVIEW_LOCATION_VERIFICATION_V1
def _location_payload(payload):
    try:
        lat = float(payload["latitude"])
        lon = float(payload["longitude"])
        accuracy = float(payload["accuracy_meters"])
    except (KeyError, ValueError, TypeError):
        raise HTTPException(400, "Valid latitude, longitude and accuracy are required")
    if not (-90 <= lat <= 90 and -180 <= lon <= 180 and 0 < accuracy <= 100000):
        raise HTTPException(400, "Invalid location coordinates or accuracy")
    return {
        "latitude": lat,
        "longitude": lon,
        "accuracy_meters": accuracy,
        "captured_at": now(),
        "source": "device_geolocation",
    }


def _location_comparison(setup, entry):
    tolerance = 200
    max_accuracy = 500
    if not setup or not entry:
        return {
            "status": "UNVERIFIED",
            "distance_meters": None,
            "tolerance_meters": tolerance,
        }
    a1, a2 = radians(setup["latitude"]), radians(entry["latitude"])
    da = a2 - a1
    dl = radians(entry["longitude"] - setup["longitude"])
    h = sin(da / 2) ** 2 + cos(a1) * cos(a2) * sin(dl / 2) ** 2
    distance = 6371000 * 2 * asin(min(1, sqrt(h)))
    setup_acc = float(setup["accuracy_meters"])
    entry_acc = float(entry["accuracy_meters"])
    uncertainty = setup_acc + entry_acc

    if max(setup_acc, entry_acc) > max_accuracy:
        status = "UNVERIFIED"
    elif distance <= tolerance:
        status = "MATCH"
    else:
        status = "MISMATCH"

    return {
        "status": status,
        "distance_meters": round(distance, 1),
        "tolerance_meters": tolerance,
        "combined_uncertainty_meters": round(uncertainty, 1),
    }


@router.post("/assignments/{assignment_id}/location/{stage}")
async def save_interview_location(
    assignment_id: str,
    stage: str,
    payload: dict,
    user=Depends(require_role("TemporaryCandidate")),
):
    if stage not in {"setup", "entry"}:
        raise HTTPException(400, "stage must be setup or entry")
    db = get_db()
    assignment = await owned_assignment(db, assignment_id, user)
    if stage == "entry" and str(assignment.get("interview_status") or "").upper() not in {"STARTED", "PAUSED"}:
        raise HTTPException(409, "Interview has not started")
    point = _location_payload(payload)
    field = "setup_location" if stage == "setup" else "entry_location"
    # Setup baseline is immutable after initial confirmation.
    if stage == "setup" and assignment.get("setup_location"):
        raise HTTPException(409, "Setup location is already confirmed")
    query = {"_id": assignment["_id"]}
    if stage == "setup":
        query["setup_location"] = {"$exists": False}
    result = await db.interview_assignments.update_one(query, {"$set": {field: point}})
    if result.modified_count != 1:
        raise HTTPException(409, "Location was already recorded")
    updated = await db.interview_assignments.find_one({"_id": assignment["_id"]})
    comparison = _location_comparison(updated.get("setup_location"), updated.get("entry_location"))
    await db.interview_assignments.update_one({"_id": assignment["_id"]}, {"$set": {"location_verification": comparison}})
    await _emit_assignment_update(db, assignment_id, "interview_assignment_updated")
    return {"location": point, "verification": comparison}


@router.get("/assignments/{assignment_id}/location")
async def get_interview_location(
    assignment_id: str,
    user=Depends(require_role("TemporaryCandidate", "Interviewer", "Admin")),
):
    db = get_db()
    assignment = await db.interview_assignments.find_one({"assignment_id": assignment_id})
    if not assignment:
        raise HTTPException(404, "Assignment not found")
    uid = str(user.get("user_id") or user.get("userid"))
    if user.get("role") == "TemporaryCandidate" and uid != str(assignment.get("candidate_id")):
        raise HTTPException(403, "Access denied")
    if user.get("role") == "Interviewer" and uid != str(assignment.get("interviewer_id")):
        raise HTTPException(403, "Access denied")
    comparison = _location_comparison(
        assignment.get("setup_location"),
        assignment.get("entry_location"),
    )
    if comparison != assignment.get("location_verification"):
        await db.interview_assignments.update_one(
            {"_id": assignment["_id"]},
            {"$set": {"location_verification": comparison}},
        )
    return {
        "setup_location": assignment.get("setup_location"),
        "entry_location": assignment.get("entry_location"),
        "verification": comparison,
    }


@router.post("/assignments/{assignment_id}/status")
async def status(assignment_id: str, data: InterviewStatusUpdate, user=Depends(require_role("Interviewer"))):
    db = get_db()
    previous = await owned_assignment(db, assignment_id, user, True)
    prev_status = str(previous.get("interview_status") or "").upper()
    if data.status == "STARTED" and prev_status == "STARTED":
        return {"message": "Interview already started"}

    utc_now = utc_naive_now()
    exam_id = f"INTEX-{assignment_id}"
    assessment_id = f"INTASM-{assignment_id}"

    interview = await db.interviews.find_one({"interview_id": previous.get("interview_id")}) or {}
    existing_bridge_exam = await db.exams.find_one({"$or": [{"examid": exam_id}, {"exam_id": exam_id}]})
    status_session_doc = None
    if previous.get("selected_session_id"):
        status_session_doc = await db.interview_sessions.find_one({"session_id": previous["selected_session_id"]})
    if not status_session_doc:
        status_session_doc = await db.interview_sessions.find_one(
            {"assignment_id": assignment_id},
            sort=[("start_at", 1)],
        )
    s_date_str, s_start_str, s_end_str, s_sched_start, s_sched_end = _format_assignment_window(
        previous, status_session_doc, interview
    )

    duration = int(
        (existing_bridge_exam or {}).get("durationminutes")
        or (existing_bridge_exam or {}).get("duration_minutes")
        or previous.get("duration_minutes")
        or interview.get("duration_minutes")
        or 60
    )
    threshold = int(
        (existing_bridge_exam or {}).get("violationthreshold")
        or (existing_bridge_exam or {}).get("violation_threshold")
        or interview.get("violation_threshold")
        or 10
    )
    interview_mode = str(interview.get("interview_mode") or "EXTERNAL").upper()
    websites = interview.get("allowed_websites") or interview.get("allowedwebsites") or []
    if not isinstance(websites, list):
        websites = [websites] if websites else []
    stop_mode = "MANUAL"

    assignment_update = {
        "interview_status": data.status,
        "updated_at": now(),
    }

    bridge_exam_update = {
        "examid": exam_id,
        "exam_id": exam_id,
        "interview_id": previous.get("interview_id"),
        "name": interview.get("name") or (existing_bridge_exam or {}).get("name") or "Interview",
        "description": interview.get("description") or (existing_bridge_exam or {}).get("description") or "",
        "instructions": interview.get("instructions") or (existing_bridge_exam or {}).get("instructions") or "",
        "date": s_date_str or (existing_bridge_exam or {}).get("date") or "",
        "starttime": s_start_str or (existing_bridge_exam or {}).get("starttime") or "",
        "start_time": s_start_str or (existing_bridge_exam or {}).get("start_time") or "",
        "endtime": s_end_str or (existing_bridge_exam or {}).get("endtime") or "",
        "end_time": s_end_str or (existing_bridge_exam or {}).get("end_time") or "",
        "scheduled_start_at": s_sched_start or (existing_bridge_exam or {}).get("scheduled_start_at"),
        "scheduled_end_at": s_sched_end or (existing_bridge_exam or {}).get("scheduled_end_at"),
        "allowedwebsites": websites,
        "allowed_websites": websites,
        "interview_mode": interview_mode,
        "examinerid": previous.get("interviewer_id"),
        "examiner_id": previous.get("interviewer_id"),
        "durationminutes": duration,
        "duration_minutes": duration,
        "violationthreshold": threshold,
        "violation_threshold": threshold,
        "stopmode": stop_mode,
        "stop_mode": stop_mode,
        "source_type": "INTERVIEW",
        "source_assignment_id": assignment_id,
        "updated_at": utc_now,
        "updatedat": utc_now,
    }

    if data.status == "STARTED":
        existing_extension = int(
            (existing_bridge_exam or {}).get("timeextensionminutes")
            or (existing_bridge_exam or {}).get("time_extension_minutes")
            or previous.get("time_extension_minutes")
            or 0
        )
        if prev_status == "PAUSED":
            paused_remaining = (
                (existing_bridge_exam or {}).get("paused_remaining_seconds")
                if (existing_bridge_exam or {}).get("paused_remaining_seconds") is not None
                else previous.get("paused_remaining_seconds")
            )
            if paused_remaining is not None:
                session_deadline = utc_now + timedelta(seconds=max(0, int(paused_remaining)))
            else:
                existing_deadline = to_naive_utc(
                    (existing_bridge_exam or {}).get("sessiondeadlineat")
                    or (existing_bridge_exam or {}).get("session_deadline_at")
                    or previous.get("session_deadline_at")
                )
                session_deadline = existing_deadline or (utc_now + timedelta(minutes=max(1, duration + existing_extension)))
            started_at = to_naive_utc(
                (existing_bridge_exam or {}).get("startedat")
                or (existing_bridge_exam or {}).get("started_at")
                or previous.get("started_at")
            ) or utc_now
        else:
            started_at = utc_now
            existing_extension = 0
            session_deadline = utc_now + timedelta(minutes=max(1, duration))
            assignment_update["admission_status"] = "APPROVED"

        assignment_update.update(
            {
                "started_at": started_at,
                "session_deadline_at": session_deadline,
                "time_extension_minutes": existing_extension,
                "paused_at": None,
                "paused_remaining_seconds": None,
            }
        )
        bridge_exam_update.update(
            {
                "status": "RUNNING",
                "examstatus": "RUNNING",
                "exam_status": "RUNNING",
                "startedat": started_at,
                "started_at": started_at,
                "sessiondeadlineat": session_deadline,
                "session_deadline_at": session_deadline,
                "timeextensionminutes": existing_extension,
                "time_extension_minutes": existing_extension,
                "paused_at": None,
                "pausedat": None,
                "paused_remaining_seconds": None,
                "pausedremainingseconds": None,
            }
        )
    elif data.status == "PAUSED":
        existing_deadline = to_naive_utc(
            (existing_bridge_exam or {}).get("sessiondeadlineat")
            or (existing_bridge_exam or {}).get("session_deadline_at")
            or previous.get("session_deadline_at")
        )
        if existing_deadline is None:
            started_at = to_naive_utc(
                (existing_bridge_exam or {}).get("startedat")
                or (existing_bridge_exam or {}).get("started_at")
                or previous.get("started_at")
            )
            existing_extension = int(
                (existing_bridge_exam or {}).get("timeextensionminutes")
                or (existing_bridge_exam or {}).get("time_extension_minutes")
                or previous.get("time_extension_minutes")
                or 0
            )
            if started_at:
                existing_deadline = started_at + timedelta(minutes=max(1, duration + existing_extension))
        remaining_seconds = max(0, int((existing_deadline - utc_now).total_seconds())) if existing_deadline else max(0, duration * 60)

        assignment_update.update(
            {
                "paused_at": utc_now,
                "paused_remaining_seconds": remaining_seconds,
            }
        )
        bridge_exam_update.update(
            {
                "status": "PAUSED",
                "examstatus": "PAUSED",
                "exam_status": "PAUSED",
                "paused_at": utc_now,
                "pausedat": utc_now,
                "paused_remaining_seconds": remaining_seconds,
                "pausedremainingseconds": remaining_seconds,
            }
        )
    elif data.status == "COMPLETED":
        assignment_update.update(
            {
                "completed_at": now(),
                "paused_at": None,
                "paused_remaining_seconds": None,
            }
        )
        bridge_exam_update.update(
            {
                "status": "COMPLETED",
                "examstatus": "COMPLETED",
                "exam_status": "COMPLETED",
                "ended_at": utc_now,
                "endedat": utc_now,
                "paused_at": None,
                "pausedat": None,
                "paused_remaining_seconds": None,
                "pausedremainingseconds": None,
            }
        )

    status_event_name = (
        "RESUMED"
        if data.status == "STARTED" and prev_status == "PAUSED"
        else "INTERVIEW_STARTED"
        if data.status == "STARTED"
        else "PAUSED"
        if data.status == "PAUSED"
        else "INTERVIEW_COMPLETED"
        if data.status == "COMPLETED"
        else f"STATUS_{data.status}"
    )
    status_event_note = (
        "Interviewer resumed the interview"
        if status_event_name == "RESUMED"
        else "Interviewer started the interview"
        if status_event_name == "INTERVIEW_STARTED"
        else "Interviewer paused the interview"
        if status_event_name == "PAUSED"
        else "Interviewer ended the interview"
        if status_event_name == "INTERVIEW_COMPLETED"
        else f"Interview status changed to {data.status}"
    )
    await db.interview_assignments.update_one(
        {"assignment_id": assignment_id},
        {
            "$set": assignment_update,
            "$push": {
                "attendance_events": {
                    "event": status_event_name,
                    "timestamp": now(),
                    "note": status_event_note,
                }
            },
        },
    )

    if data.status in {"STARTED", "PAUSED", "COMPLETED"}:
        try:
            await db.exams.update_one(
                {"$or": [{"examid": exam_id}, {"exam_id": exam_id}]},
                {"$set": bridge_exam_update, "$setOnInsert": {"created_at": utc_now, "createdat": utc_now}},
                upsert=True,
            )
        except DuplicateKeyError:
            await db.exams.update_one(
                {"$or": [{"examid": exam_id}, {"exam_id": exam_id}]},
                {"$set": bridge_exam_update},
            )
        saved_exam = await db.exams.find_one({"$or": [{"examid": exam_id}, {"exam_id": exam_id}]})
        if saved_exam:
            await emit_exam_event("exam_updated", clean(saved_exam))

    # INTERVIEW_PAUSE_RESUME_SYNC_V1
    # Pause and resume do not change candidate admission.
    if data.status in {"PAUSED", "STARTED"}:
        assessment_status = "PAUSED" if data.status == "PAUSED" else "ACTIVE"
        await db.assessments.update_one(
            {"$or": [{"assessmentid": assessment_id}, {"assessment_id": assessment_id}]},
            {
                "$set": {
                    "status": assessment_status,
                    "assessmentstatus": assessment_status,
                    "assessment_status": assessment_status,
                    "updated_at": now(),
                }
            },
        )
    elif data.status == "COMPLETED":
        completed_now = now()
        await db.assessments.update_one(
            {"$or": [{"assessmentid": assessment_id}, {"assessment_id": assessment_id}]},
            {
                "$set": {
                    "status": "COMPLETED",
                    "assessmentstatus": "COMPLETED",
                    "assessment_status": "COMPLETED",
                    "finalstatus": "COMPLETED",
                    "final_status": "COMPLETED",
                    "isfinalized": True,
                    "is_finalized": True,
                    "activesessionid": None,
                    "active_session_id": None,
                    "attendance_left_at": completed_now,
                    "attendanceleftat": completed_now,
                    "exittime": completed_now,
                    "exit_time": completed_now,
                    "finalizedat": completed_now,
                    "finalized_at": completed_now,
                    "updated_at": completed_now,
                }
            },
        )
    await _emit_assignment_update(db, assignment_id, "interview_assignment_updated")
    return {"message": f"Interview status changed to {data.status}"}


def _parse_hhmm_minutes(val: str):
    if not val or not isinstance(val, str):
        return None
    parts = val.strip().split(":")
    if len(parts) < 2:
        return None
    try:
        h = int(parts[0])
        m = int(parts[1])
    except ValueError:
        return None
    if 0 <= h <= 23 and 0 <= m <= 59:
        return h * 60 + m
    return None


def _format_minutes_12h(total_minutes: int) -> str:
    h24 = (int(total_minutes) // 60) % 24
    m = int(total_minutes) % 60
    period = "PM" if h24 >= 12 else "AM"
    h12 = h24 % 12 or 12
    return f"{h12}:{m:02d} {period}"


def _extract_slot_windows(doc: dict, sessions: list[dict]):
    """Return list of (date_str, start_min, end_min, label) from an interview + its sessions."""
    windows = []
    for s in sessions or []:
        st = s.get("start_at")
        en = s.get("end_at")
        if isinstance(st, datetime) and isinstance(en, datetime):
            d_str = st.strftime("%Y-%m-%d")
            s_min = st.hour * 60 + st.minute
            e_min = en.hour * 60 + en.minute
            if e_min > s_min:
                windows.append(
                    (
                        d_str,
                        s_min,
                        e_min,
                        f"{_format_minutes_12h(s_min)} - {_format_minutes_12h(e_min)}",
                    )
                )
    if not windows:
        d_str = str(doc.get("date") or "").strip()
        s_str = str(doc.get("start_time") or doc.get("starttime") or "").strip()
        e_str = str(doc.get("end_time") or doc.get("endtime") or "").strip()
        s_min = _parse_hhmm_minutes(s_str)
        e_min = _parse_hhmm_minutes(e_str)
        if d_str and s_min is not None and e_min is not None and e_min > s_min:
            windows.append(
                (
                    d_str,
                    s_min,
                    e_min,
                    f"{_format_minutes_12h(s_min)} - {_format_minutes_12h(e_min)}",
                )
            )
    return windows


async def _collect_global_reserved_schedules(db) -> list[dict]:
    """Return globally reserved interview slots across ALL interviewers and ALL active assignments."""
    active_assignments = await db.interview_assignments.find(
        {
            "interview_status": {"$nin": ["COMPLETED", "TERMINATED", "CANCELLED"]},
        }
    ).to_list(2000)

    if not active_assignments:
        return []

    iv_ids = list({a.get("interview_id") for a in active_assignments if a.get("interview_id")})
    cand_ids = list({a.get("candidate_id") for a in active_assignments if a.get("candidate_id")})

    iv_by_id = {}
    if iv_ids:
        for iv in await db.interviews.find({"interview_id": {"$in": iv_ids}}).to_list(2000):
            if iv.get("interview_id"):
                iv_by_id[iv["interview_id"]] = iv

    cand_name_by_id = {}
    if cand_ids:
        for u in await db.users.find({"user_id": {"$in": cand_ids}}).to_list(2000):
            uid = str(u.get("user_id") or u.get("userid") or "").strip()
            if uid:
                cand_name_by_id[uid] = str(u.get("name") or u.get("full_name") or uid).strip()

    sessions_by_assignment = {}
    sessions_by_iv_cand = {}
    legacy_sessions_by_iv = {}
    if iv_ids:
        for s in await db.interview_sessions.find({"interview_id": {"$in": iv_ids}}).to_list(5000):
            aid = s.get("assignment_id")
            cid = s.get("candidate_id")
            iid = s.get("interview_id")
            if aid:
                sessions_by_assignment.setdefault(aid, []).append(s)
            elif cid and iid:
                sessions_by_iv_cand.setdefault((iid, cid), []).append(s)
            elif iid:
                legacy_sessions_by_iv.setdefault(iid, []).append(s)

    existing_schedules = []
    for a in active_assignments:
        iv_id = a.get("interview_id")
        iv_doc = iv_by_id.get(iv_id) or {}
        if str(iv_doc.get("status") or "").upper() in {"COMPLETED", "TERMINATED", "CANCELLED", "STOPPED"}:
            continue

        aid = a.get("assignment_id") or ""
        cid = str(a.get("candidate_id") or "").strip()
        cand_name = cand_name_by_id.get(cid) or cid or "Assigned Candidate"
        iv_title = str(iv_doc.get("name") or iv_id or "Scheduled Interview").strip()

        scoped_sessions = (
            sessions_by_assignment.get(aid)
            or sessions_by_iv_cand.get((iv_id, cid))
            or legacy_sessions_by_iv.get(iv_id, [])
        )
        raw_windows = _extract_slot_windows(iv_doc, scoped_sessions)

        st_a = a.get("scheduled_start_at")
        en_a = a.get("scheduled_end_at")
        if isinstance(st_a, datetime) and isinstance(en_a, datetime):
            s_min = st_a.hour * 60 + st_a.minute
            e_min = en_a.hour * 60 + en_a.minute
            if e_min > s_min:
                raw_windows.append(
                    (
                        st_a.strftime("%Y-%m-%d"),
                        s_min,
                        e_min,
                        f"{_format_minutes_12h(s_min)} - {_format_minutes_12h(e_min)}",
                    )
                )

        seen = set()
        slots = []
        for d, sm, em, lbl in raw_windows:
            key = (d, sm, em)
            if key in seen:
                continue
            seen.add(key)
            slots.append(
                {
                    "date": d,
                    "startMin": sm,
                    "endMin": em,
                    "startTime": f"{sm // 60:02d}:{sm % 60:02d}",
                    "endTime": f"{em // 60:02d}:{em % 60:02d}",
                    "label": lbl,
                    "durationMinutes": em - sm,
                }
            )

        if slots:
            existing_schedules.append(
                {
                    "assignmentId": aid,
                    "interviewId": iv_id,
                    "title": iv_title,
                    "interviewName": iv_title,
                    "candidateId": cid,
                    "candidateName": cand_name,
                    "interviewerId": a.get("interviewer_id") or "",
                    "slots": slots,
                }
            )

    return existing_schedules


async def _find_interview_schedule_conflict(
    db,
    interviewer_id: str,
    candidate_id: str,
    candidate_name: str,
    requested_frames: list[dict],
):
    """Check globally across ALL interviewers and interviews if any requested slot overlaps a reserved slot."""
    req_windows = []
    for frame in requested_frames:
        d_str = str(frame.get("date") or "").strip()
        s_str = str(frame.get("start_time") or frame.get("start") or "").strip()
        e_str = str(frame.get("end_time") or frame.get("end") or "").strip()
        s_min = _parse_hhmm_minutes(s_str)
        e_min = _parse_hhmm_minutes(e_str)
        if d_str and s_min is not None and e_min is not None and e_min > s_min:
            req_windows.append((d_str, s_min, e_min))

    if not req_windows:
        return None

    # Ensure requested frames do not overlap each other
    for i in range(len(req_windows)):
        for j in range(i + 1, len(req_windows)):
            d1, s1, e1 = req_windows[i]
            d2, s2, e2 = req_windows[j]
            if d1 == d2 and s1 < e2 and s2 < e1:
                return "Selected timeframes cannot overlap with each other."

    global_schedules = await _collect_global_reserved_schedules(db)
    for sched in global_schedules:
        sched_iv_owner = str(sched.get("interviewerId") or "").strip()
        sched_cand_id = str(sched.get("candidateId") or "").strip()
        is_same_interviewer = bool(interviewer_id) and sched_iv_owner == str(interviewer_id).strip()
        is_same_candidate = bool(candidate_id) and sched_cand_id == str(candidate_id).strip()

        # Different interviewer AND different candidate -> no scheduling conflict
        if not is_same_interviewer and not is_same_candidate:
            continue

        iv_title = sched.get("interviewName") or sched.get("title") or "another interview"
        assigned_cand_name = sched.get("candidateName") or sched.get("candidateId") or "another candidate"
        for rd, rs, re in req_windows:
            for slot in sched.get("slots") or []:
                ed = slot["date"]
                es = slot["startMin"]
                ee = slot["endMin"]
                if rd == ed and rs < ee and es < re:
                    dur = ee - es
                    if is_same_interviewer:
                        return (
                            f"The interview '{iv_title}' has been assigned to candidate "
                            f"{assigned_cand_name} for this time frame "
                            f"{ed}, {slot['label']} ({dur} min)."
                        )
                    return (
                        f"Candidate {assigned_cand_name} is already assigned to interview "
                        f"'{iv_title}' (with another interviewer) for this time frame "
                        f"{ed}, {slot['label']} ({dur} min)."
                    )

    return None


@router.get("/eligible-candidates")
async def get_eligible_interview_candidates(
    user=Depends(require_role("Interviewer", "Admin")),
):
    """Return active TemporaryCandidates grouped by project, global reserved slots, and existing interviews."""
    db = get_db()
    uid = str(user.get("user_id") or user.get("userid") or "")
    role = str(user.get("role") or "")

    # 1. Determine projects accessible to this interviewer
    if role == "Admin":
        project_docs = await db.projects.find(
            {"is_active": True, "is_deleted": {"$ne": True}}
        ).to_list(500)
        accessible_project_ids = {
            str(p.get("project_id") or p.get("projectid") or "").strip()
            for p in project_docs
            if str(p.get("project_id") or p.get("projectid") or "").strip()
        }
    else:
        interviewer_mappings = await db.project_user_mappings.find(
            {
                "user_id": uid,
                "role": "Interviewer",
                "is_active": True,
            }
        ).to_list(500)
        accessible_project_ids = {
            str(m.get("project_id") or "").strip()
            for m in interviewer_mappings
            if str(m.get("project_id") or "").strip()
        }
        if accessible_project_ids:
            project_docs = await db.projects.find(
                {
                    "$and": [
                        {
                            "$or": [
                                {"project_id": {"$in": list(accessible_project_ids)}},
                                {"projectid": {"$in": list(accessible_project_ids)}},
                            ]
                        },
                        {"is_active": True},
                        {"is_deleted": {"$ne": True}},
                    ]
                }
            ).to_list(500)
        else:
            project_docs = []

    project_name_by_id = {}
    for p in project_docs:
        pid = str(p.get("project_id") or p.get("projectid") or "").strip()
        if pid and pid.upper() != ALL_PROJECTS_ID:
            project_name_by_id[pid] = str(
                p.get("project_name") or p.get("projectname") or pid
            ).strip()

    # 2. Load active TemporaryCandidates and their active project mappings
    temp_users = await db.users.find(
        {"role": "TemporaryCandidate", "status": "Active"}
    ).to_list(1000)

    user_by_id = {}
    for u in temp_users:
        cid = str(u.get("user_id") or u.get("userid") or "").strip()
        if cid:
            user_by_id[cid] = {
                "id": cid,
                "name": str(u.get("name") or u.get("full_name") or cid).strip(),
                "email": str(u.get("email") or "").strip(),
            }

    all_tc_mappings = await db.project_user_mappings.find(
        {"role": "TemporaryCandidate", "is_active": True}
    ).to_list(2000)

    mapped_projects_by_user = {}
    for m in all_tc_mappings:
        cid = str(m.get("user_id") or "").strip()
        pid = str(m.get("project_id") or "").strip()
        if cid and pid:
            mapped_projects_by_user.setdefault(cid, set()).add(pid)

    groups_by_pid = {
        pid: {
            "projectId": pid,
            "projectName": pname,
            "candidates": [],
        }
        for pid, pname in project_name_by_id.items()
    }
    unassigned_candidates = []

    for cid, cinfo in user_by_id.items():
        user_pids = mapped_projects_by_user.get(cid, set())
        if not user_pids:
            unassigned_candidates.append(
                {**cinfo, "projectId": "", "projectName": "General / Unassigned Project"}
            )
            continue
        for pid in sorted(user_pids):
            if pid in groups_by_pid:
                groups_by_pid[pid]["candidates"].append(
                    {**cinfo, "projectId": pid, "projectName": groups_by_pid[pid]["projectName"]}
                )

    groups = [
        {
            **grp,
            "candidates": sorted(grp["candidates"], key=lambda x: x["name"].lower()),
        }
        for grp in sorted(groups_by_pid.values(), key=lambda g: g["projectName"].lower())
        if grp["candidates"]
    ]
    if unassigned_candidates:
        groups.append(
            {
                "projectId": "",
                "projectName": "General / Unassigned Project",
                "candidates": sorted(unassigned_candidates, key=lambda x: x["name"].lower()),
            }
        )

    # 3. Return reserved slots relevant to this interviewer OR any eligible candidate
    eligible_candidate_ids = {
        c["id"]
        for grp in groups
        for c in grp.get("candidates", [])
        if c.get("id")
    }
    all_reserved_schedules = await _collect_global_reserved_schedules(db)
    if role == "Admin":
        existing_schedules = all_reserved_schedules
    else:
        existing_schedules = [
            s
            for s in all_reserved_schedules
            if str(s.get("interviewerId") or "").strip() == uid
            or str(s.get("candidateId") or "").strip() in eligible_candidate_ids
        ]

    # 4. Return existing interviews owned by this interviewer for reuse/autofill
    iv_query = {} if role == "Admin" else {"interviewer_id": uid}
    my_iv_docs = await db.interviews.find(
        {**iv_query, "status": {"$nin": ["DELETED", "CANCELLED"]}}
    ).sort("created_at", -1).to_list(500)

    my_iv_ids = [iv["interview_id"] for iv in my_iv_docs if iv.get("interview_id")]
    assigned_by_iv = {}
    if my_iv_ids:
        for a in await db.interview_assignments.find(
            {
                "interview_id": {"$in": my_iv_ids},
                "interview_status": {"$nin": ["CANCELLED", "TERMINATED"]},
            }
        ).to_list(2000):
            assigned_by_iv.setdefault(a["interview_id"], []).append(a.get("candidate_id"))

    existing_interviews = []
    for iv in my_iv_docs:
        iid = iv.get("interview_id")
        if not iid:
            continue
        websites = iv.get("allowed_websites") or iv.get("allowedwebsites") or []
        if not isinstance(websites, list):
            websites = [websites] if websites else []
        if not websites and iv.get("site_link"):
            websites = [iv.get("site_link")]
        assigned_cids = [c for c in assigned_by_iv.get(iid, []) if c]
        existing_interviews.append(
            {
                "interview_id": iid,
                "name": str(iv.get("name") or "").strip(),
                "description": str(iv.get("description") or ""),
                "allowed_websites": websites,
                "interview_mode": str(iv.get("interview_mode") or "EXTERNAL").upper(),
                "instructions": str(iv.get("instructions") or ""),
                "violation_threshold": int(iv.get("violation_threshold") or 10),
                "candidate_count": len(assigned_cids),
                "assigned_candidate_ids": assigned_cids,
                "status": str(iv.get("status") or "PUBLISHED").upper(),
            }
        )

    return {
        "groups": groups,
        "existing_schedules": existing_schedules,
        "existing_interviews": existing_interviews,
    }


@router.post("/exam-style")
async def create_exam_style_interview(payload: dict, user=Depends(require_role("Interviewer"))):
    """Create a new interview OR map a temporary candidate to an existing interview with globally non-overlapping slots."""
    db = get_db()
    existing_interview_id = str(
        payload.get("existing_interview_id") or payload.get("interview_id") or ""
    ).strip()

    raw_ids = payload.get("candidate_ids") or payload.get("candidateIds") or []
    if raw_ids and not isinstance(raw_ids, list):
        raise HTTPException(400, "candidate_ids must be a list")
    cleaned_ids = [str(cid).strip() for cid in (raw_ids or []) if str(cid).strip()]
    single_cid = str(payload.get("candidate_id") or payload.get("candidateId") or "").strip()
    if single_cid and single_cid not in cleaned_ids:
        cleaned_ids.insert(0, single_cid)

    if len(cleaned_ids) == 0:
        raise HTTPException(400, "Choose one temporary candidate for this interview")
    if len(cleaned_ids) > 1:
        raise HTTPException(400, "Select one candidate at a time")

    candidate_id = cleaned_ids[0]
    candidate_doc = await db.users.find_one(
        {"user_id": candidate_id, "role": "TemporaryCandidate", "status": "Active"}
    )
    if not candidate_doc:
        raise HTTPException(400, f"Invalid or inactive temporary candidate: {candidate_id}")

    candidate_display_name = str(
        candidate_doc.get("name") or candidate_doc.get("full_name") or candidate_id
    ).strip()

    exam_type = str(payload.get("exam_type") or "SINGLE_SESSION").upper()
    session_type = "MULTI_SESSION" if exam_type == "MULTI_SESSION" else "SINGLE_SESSION"
    duration_minutes = int(payload.get("duration_minutes") or 0)
    frames = payload.get("timeframes") or []
    if session_type == "SINGLE_SESSION":
        frames = [
            {
                "date": payload.get("date"),
                "start_time": payload.get("start_time"),
                "end_time": payload.get("end_time"),
            }
        ]

    # Validate global slot conflicts across ALL interviewers and interviews before writing anything
    conflict_msg = await _find_interview_schedule_conflict(
        db=db,
        interviewer_id=user["user_id"],
        candidate_id=candidate_id,
        candidate_name=candidate_display_name,
        requested_frames=frames,
    )
    if conflict_msg:
        raise HTTPException(409, conflict_msg)

    # Resolve candidate's project
    requested_project_id = str(payload.get("project_id") or payload.get("projectid") or "").strip()
    if not requested_project_id:
        mapping = await db.project_user_mappings.find_one(
            {"user_id": candidate_id, "role": "TemporaryCandidate", "is_active": True}
        )
        if mapping and mapping.get("project_id"):
            requested_project_id = str(mapping.get("project_id")).strip()
        elif candidate_doc.get("project_id") or candidate_doc.get("projectid"):
            requested_project_id = str(candidate_doc.get("project_id") or candidate_doc.get("projectid")).strip()

    if requested_project_id:
        project_id, project_name, is_global_interview = await _resolve_interview_project(
            db,
            requested_project_id,
            user["user_id"],
        )
    else:
        project_id, project_name, is_global_interview = (
            ALL_PROJECTS_ID,
            ALL_PROJECTS_NAME,
            True,
        )

    created = now()
    created_new_interview = False

    if existing_interview_id:
        existing_iv = await db.interviews.find_one(
            {"interview_id": existing_interview_id, "interviewer_id": user["user_id"]}
        )
        if not existing_iv:
            raise HTTPException(404, "Selected existing interview was not found")

        already_assigned = await db.interview_assignments.find_one(
            {
                "interview_id": existing_interview_id,
                "candidate_id": candidate_id,
                "interview_status": {"$nin": ["CANCELLED", "TERMINATED"]},
            }
        )
        if already_assigned:
            raise HTTPException(
                409,
                f"Candidate {candidate_display_name} is already assigned to '{existing_iv.get('name')}'.",
            )

        iid = existing_interview_id
        doc = dict(existing_iv)
        await db.interviews.update_one(
            {"interview_id": iid},
            {"$set": {"updated_at": created}},
        )
    else:
        name = str(payload.get("name") or payload.get("exam_name") or "").strip()
        if len(name) < 3:
            raise HTTPException(400, "Interview name must contain at least 3 characters")

        interview_mode = str(payload.get("interview_mode") or "EXTERNAL").upper()
        if interview_mode not in {"EXTERNAL", "NATIVE_LIVE"}:
            raise HTTPException(400, "Invalid interview mode")
        allowed = payload.get("allowed_websites") or []
        if interview_mode == "EXTERNAL" and (not isinstance(allowed, list) or not allowed):
            raise HTTPException(400, "Add at least one allowed website")
        if interview_mode == "NATIVE_LIVE":
            allowed = []

        iid = await generate_custom_id("interviews", "interview_id", "INT", 6)
        doc = {
            "interview_id": iid,
            "name": name,
            "description": payload.get("description", ""),
            "project_id": project_id,
            "project_name": project_name,
            "is_global": is_global_interview,
            "site_link": allowed[0] if allowed else "",
            "allowed_websites": allowed,
            "interview_mode": interview_mode,
            "session_type": session_type,
            "session_stop_mode": "MANUAL",
            "duration_minutes": duration_minutes,
            "violation_threshold": int(payload.get("violation_threshold") or 10),
            "instructions": payload.get("instructions") or payload.get("candidate_instructions") or "",
            "interviewer_id": user["user_id"],
            "status": str(payload.get("status") or "Published").upper(),
            "created_at": created,
            "updated_at": created,
        }
        await db.interviews.insert_one(doc)
        created_new_interview = True

    aid = await generate_custom_id("interview_assignments", "assignment_id", "IASN", 7)

    sessions = []
    for frame in frames:
        date_text = str(frame.get("date") or "").strip()
        start_text = str(frame.get("start_time") or frame.get("start") or "").strip()
        end_text = str(frame.get("end_time") or frame.get("end") or "").strip()
        if not date_text or not start_text or not end_text:
            continue
        try:
            start_at = datetime.fromisoformat(f"{date_text}T{start_text}").replace(tzinfo=timezone.utc)
            end_at = datetime.fromisoformat(f"{date_text}T{end_text}").replace(tzinfo=timezone.utc)
        except ValueError:
            if created_new_interview:
                await db.interviews.delete_one({"interview_id": iid})
            raise HTTPException(400, "Invalid interview date or time")
        if end_at <= start_at:
            if created_new_interview:
                await db.interviews.delete_one({"interview_id": iid})
            raise HTTPException(400, "Session end time must be after start time")
        sid = await generate_custom_id("interview_sessions", "session_id", "ISES", 7)
        session = {
            "session_id": sid,
            "interview_id": iid,
            "assignment_id": aid,
            "candidate_id": candidate_id,
            "candidate_name": candidate_display_name,
            "interview_name": doc.get("name") or iid,
            "interviewer_id": user["user_id"],
            "start_at": start_at,
            "end_at": end_at,
            "capacity": int(frame.get("capacity") or 1),
            "reserved_count": 0,
            "status": "AVAILABLE",
        }
        await db.interview_sessions.insert_one(session)
        sessions.append(clean(session))

    if not sessions:
        if created_new_interview:
            await db.interviews.delete_one({"interview_id": iid})
        raise HTTPException(400, "At least one valid interview session is required")

    assignment_doc = {
        "assignment_id": aid,
        "interview_id": iid,
        "project_id": project_id or None,
        "project_name": project_name or (ALL_PROJECTS_NAME if is_global_interview else ""),
        "is_global": is_global_interview,
        "interviewer_id": user["user_id"],
        "candidate_id": candidate_id,
        "session_type": session_type,
        "duration_minutes": duration_minutes,
        "profile_setup_status": "PENDING",
        "profile_picture_url": "",
        "selected_session_id": None,
        "interview_status": "ASSIGNED",
        "admission_status": "WAITING_FOR_START",
        "admission_generation": 0,
        "created_at": created,
        "updated_at": created,
    }
    await db.interview_assignments.insert_one(assignment_doc)
    await _emit_assignment_update(db, aid, "interview_assignment_created")
    return {
        "interview": clean(doc),
        "sessions": sessions,
        "assignment": clean(assignment_doc),
        "reused_existing_interview": not created_new_interview,
    }



def _format_assignment_window(assignment: dict, session_doc: dict | None = None, interview_doc: dict | None = None):
    """Extract (date_str, start_time_str, end_time_str, scheduled_start_at, scheduled_end_at) for bridge exam records."""
    st = (assignment or {}).get("scheduled_start_at") or (session_doc or {}).get("start_at")
    en = (assignment or {}).get("scheduled_end_at") or (session_doc or {}).get("end_at")

    if isinstance(st, str):
        try:
            st = datetime.fromisoformat(st.replace("Z", "+00:00"))
        except ValueError:
            st = None
    if isinstance(en, str):
        try:
            en = datetime.fromisoformat(en.replace("Z", "+00:00"))
        except ValueError:
            en = None

    date_str = ""
    start_str = ""
    end_str = ""

    if isinstance(st, datetime):
        date_str = st.strftime("%Y-%m-%d")
        start_str = st.strftime("%H:%M")
    if isinstance(en, datetime):
        if not date_str:
            date_str = en.strftime("%Y-%m-%d")
        end_str = en.strftime("%H:%M")

    if not date_str and interview_doc:
        date_str = str(interview_doc.get("date") or "").strip()
    if not start_str and interview_doc:
        start_str = str(interview_doc.get("start_time") or interview_doc.get("starttime") or "").strip()
    if not end_str and interview_doc:
        end_str = str(interview_doc.get("end_time") or interview_doc.get("endtime") or "").strip()

    return date_str, start_str, end_str, st, en


# TEMPORARY CANDIDATE CANDIDATE-FLOW BRIDGE
@router.post("/assignments/{assignment_id}/candidate-flow")
async def temporary_candidate_flow(
    assignment_id: str,
    user=Depends(require_role("TemporaryCandidate")),
):
    db = get_db()

    assignment = await owned_assignment(db, assignment_id, user)

    interview = await db.interviews.find_one({"interview_id": assignment["interview_id"]}) or {}
    session_doc = None
    if assignment.get("selected_session_id"):
        session_doc = await db.interview_sessions.find_one({"session_id": assignment["selected_session_id"]})
    if not session_doc:
        session_doc = await db.interview_sessions.find_one(
            {"assignment_id": assignment_id},
            sort=[("start_at", 1)],
        )
    if not session_doc:
        session_doc = await db.interview_sessions.find_one(
            {"interview_id": assignment["interview_id"]},
            sort=[("start_at", 1)],
        )

    date_str, start_time_str, end_time_str, sched_start, sched_end = _format_assignment_window(
        assignment, session_doc, interview
    )

    exam_id = f"INTEX-{assignment_id}"
    assessment_id = f"INTASM-{assignment_id}"
    current_time = now()
    utc_now = utc_naive_now()

    interview_mode = str(interview.get("interview_mode") or "EXTERNAL").upper()
    websites = interview.get("allowed_websites") or interview.get("allowedwebsites") or []

    if not isinstance(websites, list):
        websites = [websites] if websites else []

    duration = int(assignment.get("duration_minutes") or interview.get("duration_minutes") or 60)
    if not duration and isinstance(sched_start, datetime) and isinstance(sched_end, datetime) and sched_end > sched_start:
        duration = max(1, int((sched_end - sched_start).total_seconds() // 60))
    threshold = int(interview.get("violation_threshold") or 10)
    stop_mode = "MANUAL"
    project_id = interview.get("project_id") or assignment.get("project_id")
    project_name = interview.get("project_name") or assignment.get("project_name") or ""
    is_global = bool(
        interview.get("is_global", assignment.get("is_global", str(project_id or "").upper() == ALL_PROJECTS_ID))
    )

    exam = {
        "examid": exam_id,
        "exam_id": exam_id,
        "interview_id": assignment.get("interview_id"),
        "name": interview.get("name") or "Interview",
        "description": interview.get("description") or "",
        "instructions": interview.get("instructions") or "",
        "date": date_str,
        "starttime": start_time_str,
        "start_time": start_time_str,
        "endtime": end_time_str,
        "end_time": end_time_str,
        "scheduled_start_at": sched_start,
        "scheduled_end_at": sched_end,
        "selected_session_id": assignment.get("selected_session_id") or (session_doc or {}).get("session_id"),
        "project_id": project_id,
        "projectid": project_id,
        "project_name": project_name,
        "projectname": project_name,
        "is_global": is_global,
        "isglobal": is_global,
        "allowedwebsites": websites,
        "allowed_websites": websites,
        "interview_mode": interview_mode,
        "examinerid": assignment.get("interviewer_id"),
        "examiner_id": assignment.get("interviewer_id"),
        "status": "SCHEDULED",
        "examstatus": "SCHEDULED",
        "exam_status": "SCHEDULED",
        "stopmode": stop_mode,
        "stop_mode": stop_mode,
        "durationminutes": duration,
        "duration_minutes": duration,
        "timeextensionminutes": 0,
        "time_extension_minutes": 0,
        "violationthreshold": threshold,
        "violation_threshold": threshold,
        "source_type": "INTERVIEW",
        "source_assignment_id": assignment_id,
        "updated_at": utc_now,
        "updatedat": utc_now,
    }

    assessment = {
        "assessmentid": assessment_id,
        "assessment_id": assessment_id,
        "examid": exam_id,
        "exam_id": exam_id,
        "project_id": project_id,
        "projectid": project_id,
        "project_name": project_name,
        "projectname": project_name,
        "is_global": is_global,
        "isglobal": is_global,
        "candidateid": assignment.get("candidate_id"),
        "candidate_id": assignment.get("candidate_id"),
        "status": "ASSIGNED",
        "assessmentstatus": "ASSIGNED",
        "assessment_status": "ASSIGNED",
        "attendance_status": "PRESENT",
        "violationcount": 0,
        "violation_count": 0,
        "warningcount": 0,
        "warning_count": 0,
        "hasenteredexam": False,
        "has_entered_exam": False,
        "requiresreentryapproval": False,
        "requires_reentry_approval": False,
        "source_type": "INTERVIEW",
        "source_assignment_id": assignment_id,
        "profile_picture_url": assignment.get("profile_picture_url"),
        "updated_at": current_time,
    }

    existing_bridge_exam = await db.exams.find_one({"$or": [{"examid": exam_id}, {"exam_id": exam_id}]})
    interview_status = str(assignment.get("interview_status") or "").upper()

    if existing_bridge_exam:
        existing_status = (
            existing_bridge_exam.get("status")
            or existing_bridge_exam.get("examstatus")
            or existing_bridge_exam.get("exam_status")
            or "SCHEDULED"
        )

        # Older bridge records were created with ACTIVE, but assessment entry
        # accepts only RUNNING. Normalize only this interview bridge record.
        existing_status = str(existing_status).upper()
        if existing_status == "ACTIVE":
            existing_status = "RUNNING"
        if interview_status not in {
            "STARTED",
            "PAUSED",
            "COMPLETED",
        } and not existing_bridge_exam.get("startedat"):
            existing_status = "SCHEDULED"
        exam["status"] = existing_status
        exam["examstatus"] = existing_status
        exam["exam_status"] = existing_status

        started_at = to_naive_utc(
            existing_bridge_exam.get("startedat")
            or existing_bridge_exam.get("started_at")
            or assignment.get("started_at")
        )
        if started_at:
            exam["startedat"] = started_at
            exam["started_at"] = started_at

        extension_minutes = int(
            existing_bridge_exam.get("timeextensionminutes")
            or existing_bridge_exam.get("time_extension_minutes")
            or assignment.get("time_extension_minutes")
            or 0
        )
        exam["timeextensionminutes"] = extension_minutes
        exam["time_extension_minutes"] = extension_minutes

        deadline = to_naive_utc(
            existing_bridge_exam.get("sessiondeadlineat")
            or existing_bridge_exam.get("session_deadline_at")
            or assignment.get("session_deadline_at")
        )
        if not deadline and existing_status == "RUNNING":
            base_start = started_at or utc_now
            deadline = base_start + timedelta(minutes=max(1, duration + extension_minutes))
            if not started_at:
                exam["startedat"] = base_start
                exam["started_at"] = base_start
        if deadline:
            exam["sessiondeadlineat"] = deadline
            exam["session_deadline_at"] = deadline

        paused_at = to_naive_utc(
            existing_bridge_exam.get("paused_at")
            or existing_bridge_exam.get("pausedat")
            or assignment.get("paused_at")
        )
        paused_remaining = (
            existing_bridge_exam.get("paused_remaining_seconds")
            if existing_bridge_exam.get("paused_remaining_seconds") is not None
            else existing_bridge_exam.get("pausedremainingseconds")
            if existing_bridge_exam.get("pausedremainingseconds") is not None
            else assignment.get("paused_remaining_seconds")
        )
        if paused_at:
            exam["paused_at"] = paused_at
            exam["pausedat"] = paused_at
        if paused_remaining is not None:
            exam["paused_remaining_seconds"] = int(paused_remaining)
            exam["pausedremainingseconds"] = int(paused_remaining)
    elif interview_status in {"STARTED", "PAUSED", "COMPLETED"}:
        mapped_status = "RUNNING" if interview_status == "STARTED" else interview_status
        started_at = to_naive_utc(assignment.get("started_at")) or utc_now
        extension_minutes = int(assignment.get("time_extension_minutes") or 0)
        deadline = to_naive_utc(assignment.get("session_deadline_at")) or (
            started_at + timedelta(minutes=max(1, duration + extension_minutes))
        )
        exam.update(
            {
                "status": mapped_status,
                "examstatus": mapped_status,
                "exam_status": mapped_status,
                "startedat": started_at,
                "started_at": started_at,
                "sessiondeadlineat": deadline,
                "session_deadline_at": deadline,
                "timeextensionminutes": extension_minutes,
                "time_extension_minutes": extension_minutes,
            }
        )
        if assignment.get("paused_remaining_seconds") is not None:
            exam["paused_remaining_seconds"] = int(assignment.get("paused_remaining_seconds"))
            exam["pausedremainingseconds"] = int(assignment.get("paused_remaining_seconds"))

    try:
        await db.exams.update_one(
            {"$or": [{"examid": exam_id}, {"exam_id": exam_id}]},
            {"$set": exam, "$setOnInsert": {"created_at": utc_now, "createdat": utc_now}},
            upsert=True,
        )
    except DuplicateKeyError:
        await db.exams.update_one(
            {"$or": [{"examid": exam_id}, {"exam_id": exam_id}]},
            {"$set": exam},
        )

    assessment_metadata_update = {
        "examid": exam_id,
        "exam_id": exam_id,
        "project_id": project_id,
        "projectid": project_id,
        "project_name": project_name,
        "projectname": project_name,
        "is_global": is_global,
        "isglobal": is_global,
        "candidateid": assignment.get("candidate_id"),
        "candidate_id": assignment.get("candidate_id"),
        "source_type": "INTERVIEW",
        "source_assignment_id": assignment_id,
        "profile_picture_url": assignment.get("profile_picture_url"),
        "updated_at": current_time,
        "updatedat": current_time,
    }

    existing_bridge_assessment = await db.assessments.find_one(
        {"$or": [{"assessmentid": assessment_id}, {"assessment_id": assessment_id}]}
    )
    if existing_bridge_assessment:
        # Refresh bridge metadata without resetting an ACTIVE session, its
        # session id, heartbeat, entered state, counters, or final state.
        await db.assessments.update_one(
            {"_id": existing_bridge_assessment["_id"]},
            {"$set": assessment_metadata_update},
        )
    else:
        assessment["created_at"] = current_time
        assessment["createdat"] = current_time
        assessment["updatedat"] = current_time
        try:
            await db.assessments.insert_one(assessment)
        except DuplicateKeyError:
            await db.assessments.update_one(
                {"$or": [{"assessmentid": assessment_id}, {"assessment_id": assessment_id}]},
                {"$set": assessment_metadata_update},
            )

    saved_assessment = await db.assessments.find_one(
        {"$or": [{"assessmentid": assessment_id}, {"assessment_id": assessment_id}]}
    )

    return {"exam": clean(exam), "assessment": clean(saved_assessment)}


# INTERVIEW_ADMISSION_V1
@router.get("/assignments/{assignment_id}/admission")
async def interview_admission(
    assignment_id: str,
    user=Depends(require_role("TemporaryCandidate", "Interviewer", "Admin")),
):
    db = get_db()
    a = await db.interview_assignments.find_one({"assignment_id": assignment_id})
    if not a:
        raise HTTPException(404, "Assignment not found")
    uid = user.get("user_id") or user.get("userid")
    if user.get("role") == "TemporaryCandidate" and str(uid) != str(a.get("candidate_id")):
        raise HTTPException(403, "Access denied")
    if user.get("role") == "Interviewer" and str(uid) != str(a.get("interviewer_id")):
        raise HTTPException(403, "Access denied")
    history = (
        await db.interview_reentry_requests.find({"assignment_id": assignment_id})
        .sort("request_number", -1)
        .to_list(100)
    )
    return {
        "interview_status": a.get("interview_status"),
        "admission_status": a.get("admission_status", "WAITING_FOR_START"),
        "admission_generation": a.get("admission_generation", 0),
        "request_count": int(a.get("reentry_request_count") or 0),
        "successful_reentries": int(a.get("successful_reentry_count") or 0),
        "pending_request": clean(next((x for x in history if x.get("status") == "PENDING"), None)),
        "request_history": [clean(x) for x in history] if user.get("role") in {"Interviewer", "Admin"} else [],
        "reasons_pending": sum(
            1 for x in history if x.get("status") == "APPROVED" and x.get("reason_status") != "RECORDED"
        ),
    }


@router.post("/assignments/{assignment_id}/request-entry")
async def request_interview_entry(assignment_id: str, user=Depends(require_role("TemporaryCandidate"))):
    db = get_db()
    a = await owned_assignment(db, assignment_id, user)
    if str(a.get("interview_status") or "").upper() in {"COMPLETED", "TERMINATED"}:
        raise HTTPException(409, "Interview has ended")
    if str(a.get("interview_status") or "").upper() not in {"STARTED", "PAUSED"}:
        return {"admission_status": "WAITING_FOR_START"}
    current = a.get("admission_status")
    if current in {"APPROVED", "REJOIN_PENDING"}:
        return {"admission_status": current}
    if current == "ADMITTED":
        return {"admission_status": "ADMITTED"}
    # A rejected candidate can request again without providing a reason.
    updated = await db.interview_assignments.find_one_and_update(
        {"_id": a["_id"], "admission_status": {"$in": ["DISCONNECTED", "REJECTED", "REJOIN_REQUIRED"]}},
        {
            "$inc": {"reentry_request_count": 1},
            "$set": {"admission_status": "REJOIN_PENDING", "admission_requested_at": now()},
        },
        return_document=True,
    )
    if not updated:
        raise HTTPException(409, "Admission status changed")
    number = int(updated.get("reentry_request_count") or 1)
    req_time = now()
    disconnected_at = a.get("last_disconnected_at") or a.get("admission_requested_at")
    await db.interview_reentry_requests.insert_one(
        {
            "assignment_id": assignment_id,
            "request_number": number,
            "candidate_id": a.get("candidate_id"),
            "interviewer_id": a.get("interviewer_id"),
            "reason": "",
            "reason_status": "NOT_RECORDED",
            "status": "PENDING",
            "disconnected_at": disconnected_at,
            "requested_at": req_time,
        }
    )
    await db.interview_assignments.update_one(
        {"_id": a["_id"]},
        {
            "$push": {
                "attendance_events": {
                    "event": "REENTRY_REQUESTED",
                    "timestamp": req_time,
                    "request_number": number,
                    "note": f"Candidate submitted re-entry request #{number}",
                }
            }
        },
    )
    await _emit_assignment_update(db, assignment_id, "interview_assignment_updated")
    return {"admission_status": "REJOIN_PENDING", "request_number": number}


@router.post("/assignments/{assignment_id}/admission-decision")
async def decide_interview_entry(assignment_id: str, payload: dict, user=Depends(require_role("Interviewer"))):
    db = get_db()
    a = await owned_assignment(db, assignment_id, user, True)
    decision = str(payload.get("decision") or "").upper()
    if decision not in {"APPROVE", "REJECT"}:
        raise HTTPException(400, "Invalid admission decision")
    if str(a.get("interview_status") or "").upper() not in {"STARTED", "PAUSED"}:
        raise HTTPException(409, "Interview is not running")
    pending = await db.interview_reentry_requests.find_one(
        {"assignment_id": assignment_id, "status": "PENDING"}, sort=[("request_number", -1)]
    )
    if not pending or a.get("admission_status") != "REJOIN_PENDING":
        raise HTTPException(409, "No pending re-entry request")
    result = await db.interview_assignments.update_one(
        {"_id": a["_id"], "admission_status": "REJOIN_PENDING"},
        {
            "$set": {
                "admission_status": "APPROVED" if decision == "APPROVE" else "REJECTED",
                "admission_reviewed_at": now(),
                "admission_reviewed_by": user.get("user_id"),
            }
        },
    )
    if result.modified_count != 1:
        raise HTTPException(409, "Admission state changed")
    review_time = now()
    final_dec = "APPROVED" if decision == "APPROVE" else "REJECTED"
    await db.interview_reentry_requests.update_one(
        {"_id": pending["_id"], "status": "PENDING"},
        {
            "$set": {
                "status": final_dec,
                "reviewed_at": review_time,
                "reviewed_by": user.get("user_id"),
            }
        },
    )
    req_num = pending.get("request_number")
    await db.interview_assignments.update_one(
        {"_id": a["_id"]},
        {
            "$push": {
                "attendance_events": {
                    "event": "REENTRY_APPROVED" if decision == "APPROVE" else "REENTRY_REJECTED",
                    "timestamp": review_time,
                    "request_number": req_num,
                    "note": (
                        f"Interviewer approved re-entry request #{req_num}"
                        if decision == "APPROVE"
                        else f"Interviewer rejected re-entry request #{req_num}"
                    ),
                }
            }
        },
    )
    await _emit_assignment_update(db, assignment_id, "interview_assignment_updated")
    return {"admission_status": "APPROVED" if decision == "APPROVE" else "REJECTED"}


# INTERVIEW_REASON_AFTER_ADMISSION_V1
@router.patch("/assignments/{assignment_id}/reentry/{request_number}/reason")
async def record_interview_reentry_reason(
    assignment_id: str,
    request_number: int,
    payload: dict,
    user=Depends(require_role("Interviewer")),
):
    db = get_db()
    await owned_assignment(db, assignment_id, user, True)
    reason = str(payload.get("reason") or "").strip()
    if len(reason) < 5 or len(reason) > 1000:
        raise HTTPException(400, "Reason must contain 5 to 1000 characters")
    request = await db.interview_reentry_requests.find_one(
        {"assignment_id": assignment_id, "request_number": request_number}
    )
    if not request:
        raise HTTPException(404, "Re-entry record not found")
    if request.get("status") != "APPROVED":
        raise HTTPException(409, "Only approved re-entry requests can have a reason recorded")
    if request.get("reason_status") == "RECORDED":
        raise HTTPException(409, "Reason already recorded")
    result = await db.interview_reentry_requests.update_one(
        {"_id": request["_id"], "reason_status": {"$ne": "RECORDED"}},
        {
            "$set": {
                "reason": reason,
                "reason_status": "RECORDED",
                "reason_recorded_by": user.get("user_id"),
                "reason_recorded_at": now(),
            }
        },
    )
    if result.modified_count != 1:
        raise HTTPException(409, "Reason was already recorded")
    return {"success": True, "request_number": request_number, "reason_status": "RECORDED"}


# INTERVIEW_THRESHOLD_DECISION_V1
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
    assessment = await db.assessments.find_one(
        {"$or": [{"assessmentid": assessment_id}, {"assessment_id": assessment_id}]}
    )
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
        update.update(
            {
                "status": "ACTIVE",
                "assessmentstatus": "ACTIVE",
                "assessment_status": "ACTIVE",
                "interviewthresholdreached": False,
                "interview_threshold_reached": False,
                "requiresreentryapproval": False,
                "requires_reentry_approval": False,
            }
        )
    else:
        update.update(
            {
                "status": "TERMINATED",
                "assessmentstatus": "TERMINATED",
                "assessment_status": "TERMINATED",
                "finalstatus": "TERMINATED",
                "final_status": "TERMINATED",
                "isfinalized": True,
                "is_finalized": True,
                "activesessionid": None,
                "active_session_id": None,
                "finalizedreason": "INTERVIEWER_TERMINATED",
                "finalized_reason": "INTERVIEWER_TERMINATED",
                "finalizedat": current_time,
                "finalized_at": current_time,
            }
        )
    if decision == "TERMINATE":
        update.update(
            {
                "attendance_left_at": current_time,
                "attendanceleftat": current_time,
                "exittime": current_time,
                "exit_time": current_time,
            }
        )
    await db.assessments.update_one({"_id": assessment["_id"]}, {"$set": update})
    if decision == "TERMINATE":
        await db.interview_assignments.update_one(
            {"_id": assignment["_id"]},
            {
                "$set": {
                    "interview_status": "TERMINATED",
                    "completed_at": current_time,
                    "updated_at": current_time,
                },
                "$push": {
                    "attendance_events": {
                        "event": "INTERVIEW_TERMINATED",
                        "timestamp": current_time,
                        "note": "Interviewer terminated interview after violation threshold",
                    }
                },
            },
        )
    updated = await db.assessments.find_one({"_id": assessment["_id"]})
    return {"message": f"Interview threshold decision: {decision}", "assessment": clean(updated)}


# INTERVIEWER ASSIGNMENT MONITOR ENDPOINT
@router.get("/assignments/{assignment_id}/monitor")
async def monitor_interview_assignment(
    assignment_id: str,
    user=Depends(require_role("Interviewer", "Admin")),
):
    db = get_db()

    assignment = await db.interview_assignments.find_one({"assignment_id": assignment_id})

    if not assignment:
        raise HTTPException(status_code=404, detail="Interview assignment not found")

    if user.get("role") != "Admin" and str(assignment.get("interviewer_id")) != str(user.get("user_id")):
        raise HTTPException(status_code=403, detail="This interview is not assigned to this interviewer")

    interview = await db.interviews.find_one({"interview_id": assignment.get("interview_id")})

    candidate = await db.users.find_one(
        {
            "$or": [
                {"user_id": assignment.get("candidate_id")},
                {"userid": assignment.get("candidate_id")},
            ]
        }
    )

    bridge_exam_id = f"INTEX-{assignment_id}"
    bridge_assessment_id = f"INTASM-{assignment_id}"

    bridge_exam = await db.exams.find_one(
        {"$or": [{"examid": bridge_exam_id}, {"exam_id": bridge_exam_id}]}
    )

    bridge_assessment = await db.assessments.find_one(
        {"$or": [{"assessmentid": bridge_assessment_id}, {"assessment_id": bridge_assessment_id}]}
    )

    violations = (
        await db.violations.find(
            {"$or": [{"assessmentid": bridge_assessment_id}, {"assessment_id": bridge_assessment_id}]}
        )
        .sort("created_at", -1)
        .to_list(300)
    )
    warnings = (
        await db.warnings.find(
            {"$or": [{"assessmentid": bridge_assessment_id}, {"assessment_id": bridge_assessment_id}]}
        )
        .sort("created_at", -1)
        .to_list(300)
    )

    return {
        "assignment": clean(assignment),
        "interview": clean(interview),
        "candidate": clean(candidate),
        "exam": clean(bridge_exam),
        "assessment": clean(bridge_assessment),
        "violations": [clean(item) for item in violations],
        "warnings": [clean(item) for item in warnings],
    }



def _dt_sort_key(value):
    if isinstance(value, datetime):
        if value.tzinfo is not None:
            return value.astimezone(timezone.utc).replace(tzinfo=None)
        return value
    if isinstance(value, str) and value.strip():
        try:
            parsed = datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
            if parsed.tzinfo is not None:
                return parsed.astimezone(timezone.utc).replace(tzinfo=None)
            return parsed
        except ValueError:
            return datetime.max
    return datetime.max


def _calculate_interview_credibility(warning_count: int, violation_count: int) -> int:
    warning_penalty = max(0, int(warning_count or 0)) * 1
    violation_penalty = max(0, int(violation_count or 0)) * 10
    return max(0, min(100, 100 - warning_penalty - violation_penalty))


# INTERVIEW_CANDIDATE_REPORT_V1
@router.get("/{interview_id}/report")
async def get_interview_report(
    interview_id: str,
    user=Depends(require_role("Interviewer", "Admin")),
):
    """Return a comprehensive interview report matching the assessment report structure,
    including join/leave timestamps, disconnect & re-entry request timeline,
    and all violations with evidence availability for image proof."""
    db = get_db()
    uid = str(user.get("user_id") or user.get("userid") or "")
    role = str(user.get("role") or "")

    interview = await db.interviews.find_one({"interview_id": interview_id})
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    if role != "Admin" and str(interview.get("interviewer_id") or "") != uid:
        raise HTTPException(status_code=403, detail="Access denied")

    assignments = (
        await db.interview_assignments.find({"interview_id": interview_id})
        .sort("created_at", -1)
        .to_list(500)
    )

    candidate_rows = []
    all_starts = []
    all_ends = []
    total_active_violations = 0
    total_warnings = 0
    total_reentries = 0
    credibility_scores = []

    for a in assignments:
        aid = a.get("assignment_id")
        cid = str(a.get("candidate_id") or "")
        bridge_exam_id = f"INTEX-{aid}"
        bridge_assessment_id = f"INTASM-{aid}"

        cand_doc = await db.users.find_one(
            {"$or": [{"user_id": cid}, {"userid": cid}]}
        ) or {}
        bridge_exam = await db.exams.find_one(
            {"$or": [{"examid": bridge_exam_id}, {"exam_id": bridge_exam_id}]}
        ) or {}
        bridge_assessment = await db.assessments.find_one(
            {"$or": [{"assessmentid": bridge_assessment_id}, {"assessment_id": bridge_assessment_id}]}
        ) or {}

        reentry_docs = (
            await db.interview_reentry_requests.find({"assignment_id": aid})
            .sort("request_number", 1)
            .to_list(200)
        )
        violation_docs = (
            await db.violations.find(
                {"$or": [{"assessmentid": bridge_assessment_id}, {"assessment_id": bridge_assessment_id}]}
            )
            .sort("created_at", 1)
            .to_list(500)
        )
        warning_docs = (
            await db.warnings.find(
                {"$or": [{"assessmentid": bridge_assessment_id}, {"assessment_id": bridge_assessment_id}]}
            )
            .sort("created_at", 1)
            .to_list(500)
        )

        # Resolve join / leave times
        joined_at = (
            a.get("first_joined_at")
            or bridge_assessment.get("attendance_joined_at")
            or bridge_assessment.get("attendancejoinedat")
            or bridge_assessment.get("activetime")
            or bridge_assessment.get("active_time")
            or a.get("started_at")
            or bridge_exam.get("startedat")
            or bridge_exam.get("started_at")
        )
        left_at = (
            a.get("completed_at")
            or bridge_assessment.get("finalized_at")
            or bridge_assessment.get("finalizedat")
            or bridge_assessment.get("attendance_left_at")
            or bridge_assessment.get("attendanceleftat")
            or bridge_assessment.get("exittime")
            or bridge_assessment.get("exit_time")
            or bridge_exam.get("ended_at")
            or bridge_exam.get("endedat")
        )
        if joined_at:
            all_starts.append(joined_at)
        if left_at:
            all_ends.append(left_at)

        # Format violations with review status and evidence flag
        formatted_violations = []
        active_violation_count = 0
        for v in violation_docs:
            vid = v.get("violationid") or v.get("violation_id") or ""
            review_status = str(v.get("review_status") or v.get("reviewstatus") or "PENDING").upper()
            if review_status not in {"REJECTED", "DISMISSED"}:
                active_violation_count += 1
            ev_available = bool(
                v.get("evidenceavailable")
                or v.get("evidence_available")
                or v.get("evidenceobject")
                or v.get("evidence_object")
                or v.get("screenshotpath")
                or v.get("screenshot_path")
            )
            formatted_violations.append(
                {
                    "violation_id": vid,
                    "violationid": vid,
                    "timestamp": v.get("created_at") or v.get("createdat") or v.get("timestamp"),
                    "type": v.get("detail") or v.get("issue") or v.get("detection_type") or v.get("detectiontype") or "violation",
                    "detail": v.get("detail") or v.get("issue") or "",
                    "category": v.get("category") or "",
                    "severity": v.get("severity") or "medium",
                    "confidence": v.get("confidence"),
                    "message": v.get("message") or v.get("detail") or "Violation recorded",
                    "review_status": review_status,
                    "review_reason": v.get("review_reason") or v.get("reviewreason") or "",
                    "evidence_available": ev_available,
                }
            )

        formatted_warnings = [
            {
                "warning_id": w.get("warningid") or w.get("warning_id") or "",
                "timestamp": w.get("created_at") or w.get("createdat") or w.get("timestamp"),
                "type": w.get("detail") or w.get("issue") or w.get("detection_type") or w.get("detectiontype") or "warning",
                "message": w.get("message") or w.get("detail") or "Warning recorded",
            }
            for w in warning_docs
        ]

        warning_count = len(formatted_warnings)
        raw_cred = bridge_assessment.get("credibilityscore")
        if raw_cred is None:
            raw_cred = bridge_assessment.get("credibility_score")
        credibility_score = (
            int(raw_cred)
            if raw_cred is not None
            else _calculate_interview_credibility(warning_count, active_violation_count)
        )

        # Build re-entry history
        reentry_history = []
        for r in reentry_docs:
            reentry_history.append(
                {
                    "request_number": int(r.get("request_number") or 0),
                    "status": str(r.get("status") or "PENDING").upper(),
                    "disconnected_at": r.get("disconnected_at"),
                    "requested_at": r.get("requested_at"),
                    "reviewed_at": r.get("reviewed_at"),
                    "rejoined_at": r.get("rejoined_at"),
                    "reason": r.get("reason") or "",
                    "reason_status": str(r.get("reason_status") or "NOT_RECORDED").upper(),
                }
            )

        # Build unified chronological session timeline
        raw_events = list(a.get("attendance_events") or [])
        if not raw_events:
            # Synthesize timeline from existing fields for interviews conducted before event logging
            if a.get("started_at"):
                raw_events.append(
                    {
                        "event": "INTERVIEW_STARTED",
                        "timestamp": a.get("started_at"),
                        "note": "Interviewer started the interview",
                    }
                )
            if joined_at:
                raw_events.append(
                    {
                        "event": "JOINED",
                        "timestamp": joined_at,
                        "note": "Candidate joined the live interview",
                    }
                )
            for r in reentry_history:
                if r.get("disconnected_at"):
                    raw_events.append(
                        {
                            "event": "LEFT_DISCONNECTED",
                            "timestamp": r.get("disconnected_at"),
                            "request_number": r.get("request_number"),
                            "note": "Candidate left or disconnected from the interview",
                        }
                    )
                if r.get("requested_at"):
                    raw_events.append(
                        {
                            "event": "REENTRY_REQUESTED",
                            "timestamp": r.get("requested_at"),
                            "request_number": r.get("request_number"),
                            "note": f"Candidate submitted re-entry request #{r.get('request_number')}",
                        }
                    )
                if r.get("reviewed_at"):
                    st_r = r.get("status")
                    raw_events.append(
                        {
                            "event": "REENTRY_APPROVED" if st_r == "APPROVED" else "REENTRY_REJECTED",
                            "timestamp": r.get("reviewed_at"),
                            "request_number": r.get("request_number"),
                            "note": (
                                f"Interviewer approved re-entry request #{r.get('request_number')}"
                                + (f" — Reason: {r.get('reason')}" if r.get("reason") else "")
                                if st_r == "APPROVED"
                                else f"Interviewer rejected re-entry request #{r.get('request_number')}"
                            ),
                        }
                    )
                if r.get("rejoined_at"):
                    raw_events.append(
                        {
                            "event": "REJOINED",
                            "timestamp": r.get("rejoined_at"),
                            "request_number": r.get("request_number"),
                            "note": f"Candidate rejoined the interview (Re-entry #{r.get('request_number')})",
                        }
                    )
            if left_at:
                end_ev = (
                    "INTERVIEW_TERMINATED"
                    if str(a.get("interview_status") or "").upper() == "TERMINATED"
                    else "INTERVIEW_COMPLETED"
                )
                raw_events.append(
                    {
                        "event": end_ev,
                        "timestamp": left_at,
                        "note": "Interview session ended",
                    }
                )

        timeline = sorted(
            [e for e in raw_events if e.get("timestamp")],
            key=lambda e: _dt_sort_key(e.get("timestamp")),
        )

        # Attach recorded reasons onto REENTRY_APPROVED timeline entries if missing
        reason_by_num = {
            r["request_number"]: r["reason"]
            for r in reentry_history
            if r.get("reason")
        }
        for ev in timeline:
            rnum = ev.get("request_number")
            if rnum in reason_by_num and ev.get("event") in {"REENTRY_APPROVED", "REJOINED"}:
                ev["recorded_reason"] = reason_by_num[rnum]

        final_status = str(
            bridge_assessment.get("finalstatus")
            or bridge_assessment.get("final_status")
            or a.get("interview_status")
            or bridge_assessment.get("status")
            or "ASSIGNED"
        ).upper()

        loc_verif = a.get("location_verification") or _location_comparison(
            a.get("setup_location"), a.get("entry_location")
        )

        reentry_req_count = max(int(a.get("reentry_request_count") or 0), len(reentry_history))
        reentry_ok_count = max(
            int(a.get("successful_reentry_count") or 0),
            sum(1 for r in reentry_history if r.get("status") == "APPROVED"),
        )

        total_active_violations += active_violation_count
        total_warnings += warning_count
        total_reentries += reentry_req_count
        credibility_scores.append(credibility_score)

        candidate_rows.append(
            {
                "assignment_id": aid,
                "assessment_id": bridge_assessment_id,
                "candidate_id": cid,
                "candidate_name": cand_doc.get("name") or cand_doc.get("full_name") or cid or "Candidate",
                "candidate_email": cand_doc.get("email") or "",
                "date_of_birth": a.get("date_of_birth") or cand_doc.get("date_of_birth") or "",
                "profile_picture_url": a.get("profile_picture_url") or "",
                "selected_session_id": a.get("selected_session_id") or "",
                "scheduled_start_at": a.get("scheduled_start_at"),
                "scheduled_end_at": a.get("scheduled_end_at"),
                "joined_at": joined_at,
                "left_at": left_at,
                "status": final_status,
                "credibility_score": credibility_score,
                "violation_count": active_violation_count,
                "total_violation_records": len(formatted_violations),
                "warning_count": warning_count,
                "reentry_request_count": reentry_req_count,
                "successful_reentry_count": reentry_ok_count,
                "reentry_history": reentry_history,
                "timeline": timeline,
                "location_verification": loc_verif,
                "has_resume": bool(a.get("has_resume")),
                "resume_filename": a.get("resume_filename") or "",
                "violations": formatted_violations,
                "warnings": formatted_warnings,
            }
        )

    avg_credibility = (
        round(sum(credibility_scores) / len(credibility_scores))
        if credibility_scores
        else 100
    )

    return {
        "interview": clean(interview),
        "summary": {
            "total_candidates": len(candidate_rows),
            "total_violations": total_active_violations,
            "total_warnings": total_warnings,
            "total_reentries": total_reentries,
            "average_credibility": avg_credibility,
            "started_at": min(all_starts, key=_dt_sort_key) if all_starts else None,
            "ended_at": max(all_ends, key=_dt_sort_key) if all_ends else None,
        },
        "candidates": candidate_rows,
    }
