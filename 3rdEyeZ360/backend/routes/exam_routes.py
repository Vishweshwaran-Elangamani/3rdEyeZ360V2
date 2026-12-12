# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : exam_routes.py
# Module    : 3rdEyeZ360 Routing Layer
# Purpose   : Defines API routes and maps incoming requests to the appropriate
#             controllers, dependencies, and authorization checks.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. create_exam() - Creates exam
# 2. get_my_exams() - Retrieves my exams
# 3. get_candidate_upcoming() - Retrieves candidate upcoming
# 4. get_exam() - Retrieves exam
# 5. extend_exam_time() - Processes extend exam time
# 6. reduce_exam_time() - Processes reduce exam time
# 7. update_stop_mode() - Updates stop mode
# 8. update_violation_threshold() - Updates violation threshold
# 9. start_exam() - Starts exam
# 10. end_exam() - Processes end exam
# 11. auto_end_exam() - Processes auto end exam
# 12. stop_exam() - Stops exam
# 13. share_individual_assessment_report() - Processes share individual assessment report
# 14. get_candidate_shared_reports() - Retrieves candidate shared reports
# 15. get_candidate_shared_report() - Retrieves candidate shared report
# 16. get_exam_cumulative_report() - Retrieves exam cumulative report
# 17. get_exam_attendance() - Retrieves exam attendance
# 18. get_exam_assessments() - Retrieves exam assessments
# 19. unassign_candidate() - Processes unassign candidate
# 20. remove_candidates_bulk() - Removes candidates bulk
# 21. assign_candidates_bulk() - Processes assign candidates bulk
# 22. assign_candidate() - Processes assign candidate
# --------------------------------------------------------------------
from datetime import datetime, timedelta, timezone
import asyncio
import logging
import uuid

from fastapi import APIRouter, Depends, HTTPException

from config.database import get_db
from middleware.auth import require_role
from utils.id_generator import generate_assessment_id
from sockets.monitoring_socket import emit_exam_event, emit_assessment_event
from services.email_service import (
    send_exam_assignment_email,
    send_exam_removal_email,
    send_assessment_report_shared_email,
)
from services.assessment_service import log_audit
from services.exam_session_service import (
    is_assessment_finalized,
    is_multi_session_exam,
    participated_in_current_session,
    prepare_exam_schedule,
)


router = APIRouter(
    prefix="/api/exams",
    tags=["Exams"],
)

logger = logging.getLogger(__name__)
MAX_CANDIDATES_PER_EXAM = 25
ALL_PROJECTS_ID = "ALL"
ALL_PROJECTS_NAME = "All Projects"


def _serialize(document: dict) -> dict:
    return {
        key: str(value) if key == "_id" else value
        for key, value in document.items()
        if key != "_id"
    }


def _get_exam_query(exam_id: str):
    return {
        "$or": [
            {"exam_id": exam_id},
            {"examid": exam_id},
        ]
    }


def _get_user_query(user_id: str):
    return {
        "$or": [
            {"user_id": user_id},
            {"userid": user_id},
        ]
    }


def _get_assessment_query(
    exam_id: str,
    candidate_id: str,
):
    return {
        "$or": [
            {
                "exam_id": exam_id,
                "candidate_id": candidate_id,
            },
            {
                "exam_id": exam_id,
                "candidateid": candidate_id,
            },
            {
                "examid": exam_id,
                "candidate_id": candidate_id,
            },
            {
                "examid": exam_id,
                "candidateid": candidate_id,
            },
        ]
    }


def _normalize_status(value, default=""):
    return str(value or default).strip().upper()


def _clean_list(value):
    if not isinstance(value, list):
        return []

    return [
        item
        for item in value
        if item not in (None, "", [])
    ]


def _to_naive_utc(value):
    if not isinstance(value, datetime):
        return None
    if value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def _duration_seconds(start_value, end_value=None) -> int:
    start_dt = _to_naive_utc(start_value)
    if not isinstance(start_dt, datetime):
        return 0
    end_dt = _to_naive_utc(end_value) if isinstance(end_value, datetime) else datetime.utcnow()
    return max(0, int((end_dt - start_dt).total_seconds()))


def _validate_violation_threshold(value) -> int:
    if isinstance(value, bool):
        raise HTTPException(
            status_code=400,
            detail="Violation threshold must be a positive integer",
        )
    try:
        threshold = int(value)
    except (TypeError, ValueError) as error:
        raise HTTPException(
            status_code=400,
            detail="Violation threshold must be a positive integer",
        ) from error
    if threshold < 1:
        raise HTTPException(
            status_code=400,
            detail="Violation threshold must be at least 1",
        )
    return threshold


def _validate_stop_mode(value) -> str:
    mode = _normalize_status(value, "BOTH")
    if mode not in {"MANUAL", "AUTOMATIC", "BOTH"}:
        raise HTTPException(
            status_code=400,
            detail="stop_mode must be MANUAL, AUTOMATIC, or BOTH",
        )
    return mode


def _validate_extension_minutes(value) -> int:
    if isinstance(value, bool):
        raise HTTPException(status_code=400, detail="Extension must be a positive whole number of minutes")
    try:
        minutes = int(value)
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=400, detail="Extension must be a positive whole number of minutes") from error
    if str(value).strip() != str(minutes) or minutes < 1:
        raise HTTPException(status_code=400, detail="Extension must be a positive whole number of minutes")
    return minutes


def _exam_payload(exam: dict) -> dict:
    exam = exam or {}
    exam_data = _serialize(exam)

    exam_status = _normalize_status(
        exam.get("status")
        or exam.get("examstatus")
    )

    exam_data["status"] = exam_status
    exam_data["examstatus"] = exam_status
    exam_data["exam_status"] = exam_status

    exam_id = (
        exam.get("exam_id")
        or exam.get("examid")
    )

    examiner_id = (
        exam.get("examiner_id")
        or exam.get("examinerid")
    )

    exam_data["examid"] = exam_id
    exam_data["exam_id"] = exam_id
    exam_data["examinerid"] = examiner_id
    exam_data["examiner_id"] = examiner_id
    project_id = exam.get("project_id") or exam.get("projectid")
    project_name = exam.get("project_name") or exam.get("projectname") or exam.get("project_name_snapshot") or ""
    exam_data["project_id"] = project_id
    exam_data["projectid"] = project_id
    is_global = bool(exam.get("is_global", exam.get("isglobal", project_id == ALL_PROJECTS_ID)))
    exam_data["project_name"] = project_name
    exam_data["projectname"] = project_name
    exam_data["is_global"] = is_global
    exam_data["isglobal"] = is_global

    exam_data["name"] = (
        exam.get("name")
        or exam.get("examname")
        or ""
    )

    exam_data["description"] = (
        exam.get("description")
        or exam.get("examdescription")
        or ""
    )

    exam_data["date"] = (
        exam.get("date")
        or exam.get("examdate")
        or ""
    )

    exam_data["starttime"] = (
        exam.get("starttime")
        or exam.get("start_time")
        or exam.get("examstarttime")
        or ""
    )

    exam_data["endtime"] = (
        exam.get("endtime")
        or exam.get("end_time")
        or exam.get("examendtime")
        or ""
    )
    exam_type = str(
        exam.get("examtype")
        or exam.get("exam_type")
        or "SINGLE_SESSION"
    ).upper()
    timeframes = (
        exam.get("timeframes")
        or exam.get("flexibleintervals")
        or exam.get("flexible_intervals")
        or []
    )
    exam_data["examtype"] = exam_type
    exam_data["exam_type"] = exam_type
    exam_data["isflexible"] = exam_type == "MULTI_SESSION"
    exam_data["is_flexible"] = exam_type == "MULTI_SESSION"
    exam_data["timeframes"] = timeframes
    exam_data["flexibleintervals"] = timeframes
    exam_data["flexible_intervals"] = timeframes
    session_number = int(exam.get("sessionnumber", exam.get("session_number", 0)) or 0)
    permanently_stopped = bool(exam.get("permanentlystopped", exam.get("permanently_stopped", False)))
    exam_data["sessionnumber"] = session_number
    exam_data["session_number"] = session_number
    exam_data["permanentlystopped"] = permanently_stopped
    exam_data["permanently_stopped"] = permanently_stopped
    stop_mode = _validate_stop_mode(exam.get("stopmode", exam.get("stop_mode", "BOTH")))
    exam_data["stopmode"] = stop_mode
    exam_data["stop_mode"] = stop_mode

    exam_data["durationminutes"] = exam.get(
        "durationminutes",
        exam.get("duration_minutes", 0),
    )
    extension_minutes = int(exam.get("timeextensionminutes", exam.get("time_extension_minutes", 0)) or 0)
    exam_data["timeextensionminutes"] = extension_minutes
    exam_data["time_extension_minutes"] = extension_minutes
    exam_data["effectivedurationminutes"] = int(exam_data["durationminutes"] or 0) + extension_minutes
    exam_data["effective_duration_minutes"] = exam_data["effectivedurationminutes"]
    deadline = exam.get("sessiondeadlineat", exam.get("session_deadline_at"))
    exam_data["sessiondeadlineat"] = deadline
    exam_data["session_deadline_at"] = deadline
    started_at = exam.get("startedat", exam.get("started_at"))
    exam_data["startedat"] = started_at
    exam_data["started_at"] = started_at
    paused_at = exam.get("pausedat", exam.get("paused_at"))
    exam_data["pausedat"] = paused_at
    exam_data["paused_at"] = paused_at
    paused_remaining = exam.get(
        "pausedremainingseconds",
        exam.get("paused_remaining_seconds"),
    )
    exam_data["pausedremainingseconds"] = paused_remaining
    exam_data["paused_remaining_seconds"] = paused_remaining

    violation_threshold = _validate_violation_threshold(
        exam.get(
            "violationthreshold",
            exam.get("violation_threshold", exam.get("threshold", 10)),
        )
    )
    exam_data["violationthreshold"] = violation_threshold
    exam_data["violation_threshold"] = violation_threshold
    exam_data["threshold"] = violation_threshold

    exam_data["instructions"] = (
        exam.get("instructions")
        or ""
    )

    exam_data["allowedwebsites"] = (
        exam.get(
            "allowedwebsites",
            exam.get("allowed_websites", []),
        )
        or []
    )

    exam_data["allowedapplications"] = (
        exam.get(
            "allowedapplications",
            exam.get("allowed_applications", []),
        )
        or []
    )

    return exam_data


def _assessment_payload(
    assessment: dict,
) -> dict:
    assessment = assessment or {}
    assessment_data = _serialize(assessment)

    assessment_status = _normalize_status(
        assessment.get("status")
        or assessment.get("assessmentstatus")
        or assessment.get("assessment_status")
    )

    final_status = _normalize_status(
        assessment.get("final_status")
        or assessment.get("finalstatus")
    )

    assessment_data["status"] = assessment_status
    assessment_data["assessmentstatus"] = (
        assessment_status
    )
    assessment_data["assessment_status"] = (
        assessment_status
    )

    assessment_data["finalstatus"] = final_status
    assessment_data["final_status"] = final_status

    assessment_id = (
        assessment.get("assessment_id")
        or assessment.get("assessmentid")
    )

    exam_id = (
        assessment.get("exam_id")
        or assessment.get("examid")
    )

    candidate_id = (
        assessment.get("candidate_id")
        or assessment.get("candidateid")
    )

    examiner_id = (
        assessment.get("examiner_id")
        or assessment.get("examinerid")
    )

    assessment_data["assessmentid"] = (
        assessment_id
    )
    assessment_data["assessment_id"] = (
        assessment_id
    )

    assessment_data["examid"] = exam_id
    assessment_data["exam_id"] = exam_id

    assessment_data["candidateid"] = candidate_id
    assessment_data["candidate_id"] = candidate_id

    assessment_data["examinerid"] = examiner_id
    assessment_data["examiner_id"] = examiner_id
    project_id = assessment.get("project_id") or assessment.get("projectid")
    project_name = assessment.get("project_name") or assessment.get("projectname") or ""
    assessment_data["project_id"] = project_id
    assessment_data["projectid"] = project_id
    is_global = bool(assessment.get("is_global", assessment.get("isglobal", project_id == ALL_PROJECTS_ID)))
    assessment_data["project_name"] = project_name
    assessment_data["projectname"] = project_name
    assessment_data["is_global"] = is_global
    assessment_data["isglobal"] = is_global

    assessment_data["allowedwebsites"] = (
        assessment.get(
            "allowedwebsites",
            assessment.get("allowed_websites", []),
        )
        or []
    )

    assessment_data["allowedapplications"] = (
        assessment.get(
            "allowedapplications",
            assessment.get(
                "allowed_applications",
                [],
            ),
        )
        or []
    )

    rejection_reason = (
        assessment.get("rejectionreason")
        or assessment.get("rejection_reason")
        or assessment.get("lastrequestreviewreason")
        or assessment.get("last_request_review_reason")
        or ""
    )
    last_request_status = (
        assessment.get("lastrequeststatus")
        or assessment.get("last_request_status")
        or ""
    )
    assessment_data["rejectionreason"] = rejection_reason
    assessment_data["rejection_reason"] = rejection_reason
    assessment_data["lastrequestreviewreason"] = rejection_reason
    assessment_data["last_request_review_reason"] = rejection_reason
    assessment_data["lastrequeststatus"] = last_request_status
    assessment_data["last_request_status"] = last_request_status
    return assessment_data


def _merge_exam_assessment(
    exam: dict,
    assessment: dict,
) -> dict:
    exam_data = _exam_payload(exam)
    assessment_data = _assessment_payload(
        assessment
    )

    return {
        **exam_data,
        **assessment_data,
        "examid": exam_data.get("examid"),
        "exam_id": exam_data.get("exam_id"),
        "assessmentid": assessment_data.get(
            "assessmentid"
        ),
        "assessment_id": assessment_data.get(
            "assessment_id"
        ),
        "candidateid": assessment_data.get(
            "candidateid"
        ),
        "candidate_id": assessment_data.get(
            "candidate_id"
        ),
        "examinerid": (
            assessment_data.get("examinerid")
            or exam_data.get("examinerid")
        ),
        "examiner_id": (
            assessment_data.get("examiner_id")
            or exam_data.get("examiner_id")
        ),
        "project_id": assessment_data.get("project_id") or assessment_data.get("projectid") or exam_data.get("project_id") or exam_data.get("projectid"),
        "projectid": assessment_data.get("projectid") or assessment_data.get("project_id") or exam_data.get("projectid") or exam_data.get("project_id"),
        "project_name": assessment_data.get("project_name") or assessment_data.get("projectname") or exam_data.get("project_name") or exam_data.get("projectname") or "",
        "projectname": assessment_data.get("projectname") or assessment_data.get("project_name") or exam_data.get("projectname") or exam_data.get("project_name") or "",
        "is_global": bool(assessment_data.get("is_global") or assessment_data.get("isglobal") or exam_data.get("is_global") or exam_data.get("isglobal")),
        "isglobal": bool(assessment_data.get("isglobal") or assessment_data.get("is_global") or exam_data.get("isglobal") or exam_data.get("is_global")),
        "name": exam_data.get("name"),
        "description": exam_data.get(
            "description",
            "",
        ),
        "date": exam_data.get("date"),
        "starttime": exam_data.get("starttime"),
        "endtime": exam_data.get("endtime"),
        "durationminutes": exam_data.get(
            "durationminutes",
            0,
        ),
        "timeextensionminutes": exam_data.get("timeextensionminutes", 0),
        "time_extension_minutes": exam_data.get("time_extension_minutes", 0),
        "effectivedurationminutes": exam_data.get("effectivedurationminutes", 0),
        "effective_duration_minutes": exam_data.get("effective_duration_minutes", 0),
        "sessiondeadlineat": exam_data.get("sessiondeadlineat"),
        "session_deadline_at": exam_data.get("session_deadline_at"),
        "pausedremainingseconds": exam_data.get("pausedremainingseconds"),
        "paused_remaining_seconds": exam_data.get("paused_remaining_seconds"),
        "allowedwebsites": (
            assessment_data.get("allowedwebsites")
            or exam_data.get("allowedwebsites")
            or []
        ),
        "allowedapplications": (
            assessment_data.get(
                "allowedapplications"
            )
            or exam_data.get(
                "allowedapplications"
            )
            or []
        ),
        "examstatus": exam_data.get(
            "examstatus",
            "",
        ),
        "exam_status": exam_data.get(
            "exam_status",
            "",
        ),
        "examtype": exam_data.get("examtype", "SINGLE_SESSION"),
        "exam_type": exam_data.get("exam_type", "SINGLE_SESSION"),
        "isflexible": exam_data.get("isflexible", False),
        "is_flexible": exam_data.get("is_flexible", False),
        "timeframes": exam_data.get("timeframes", []),
        "flexibleintervals": exam_data.get("flexibleintervals", []),
        "flexible_intervals": exam_data.get("flexible_intervals", []),
        "sessionnumber": exam_data.get("sessionnumber", 0),
        "session_number": exam_data.get("session_number", 0),
        "permanentlystopped": exam_data.get("permanentlystopped", False),
        "permanently_stopped": exam_data.get("permanently_stopped", False),
        "stopmode": exam_data.get("stopmode", "BOTH"),
        "stop_mode": exam_data.get("stop_mode", "BOTH"),
        "assessmentstatus": assessment_data.get(
            "assessmentstatus",
            "",
        ),
        "assessment_status": assessment_data.get(
            "assessment_status",
            "",
        ),
        "finalstatus": assessment_data.get(
            "finalstatus",
            "",
        ),
        "final_status": assessment_data.get(
            "final_status",
            "",
        ),
        "status": assessment_data.get(
            "assessmentstatus",
            "",
        ),
    }


async def _ensure_exam_access(
    db,
    exam_id: str,
    current_user: dict,
):
    exam = await db.exams.find_one(
        _get_exam_query(exam_id)
    )

    if not exam:
        raise HTTPException(
            status_code=404,
            detail="Exam not found",
        )

    current_user_id = (
        current_user.get("user_id")
        or current_user.get("userid")
    )

    examiner_id = (
        exam.get("examiner_id")
        or exam.get("examinerid")
    )

    if (
        current_user.get("role") in {"Examiner", "Interviewer"}
        and str(examiner_id)
        != str(current_user_id)
    ):
        raise HTTPException(
            status_code=403,
            detail="Access denied",
        )

    return exam


@router.post("")
async def create_exam(
    body: dict,
    current_user=Depends(
        require_role("Examiner", "Interviewer", "Admin")
    ),
):
    db = get_db()

    examiner_id = (
        current_user.get("user_id")
        or current_user.get("userid")
    )

    project_id = str(body.get("project_id") or body.get("projectid") or "").strip()
    if not project_id:
        raise HTTPException(status_code=400, detail="Select Project is required")
    is_global_exam = project_id.upper() == ALL_PROJECTS_ID
    project = None
    if is_global_exam:
        project_id = ALL_PROJECTS_ID
        project_name = ALL_PROJECTS_NAME
    else:
        project = await db.projects.find_one({"$and": [{"$or": [{"project_id": project_id}, {"projectid": project_id}]}, {"is_active": True}, {"is_deleted": {"$ne": True}}]})
        if not project:
            raise HTTPException(status_code=404, detail="Selected project was not found")
        if current_user.get("role") in {"Examiner", "Interviewer"}:
            examiner_mapping = await db.project_user_mappings.find_one({"project_id": project_id, "user_id": str(examiner_id), "role": "Examiner", "is_active": True})
            if not examiner_mapping:
                raise HTTPException(status_code=403, detail="You are not mapped to the selected project")
        project_name = project.get("project_name") or project.get("projectname") or ""

    name = str(
        body.get("name")
        or ""
    ).strip()

    description = str(
        body.get("description")
        or ""
    ).strip()

    date = str(
        body.get("date")
        or ""
    ).strip()

    start_time = str(
        body.get("start_time")
        or body.get("starttime")
        or ""
    ).strip()

    end_time = str(
        body.get("end_time")
        or body.get("endtime")
        or ""
    ).strip()

    instructions = str(
        body.get("instructions")
        or ""
    ).strip()
    schedule = prepare_exam_schedule(body)
    date = schedule["date"]
    start_time = schedule["start_time"]
    end_time = schedule["end_time"]

    duration_minutes = body.get(
        "duration_minutes",
        body.get("durationminutes"),
    )

    violation_threshold = _validate_violation_threshold(
        body.get(
            "violation_threshold",
            body.get("violationthreshold", body.get("threshold", 10)),
        )
    )

    allowed_websites = _clean_list(
        body.get(
            "allowed_websites",
            body.get("allowedwebsites", []),
        )
    )

    allowed_applications = _clean_list(
        body.get(
            "allowed_applications",
            body.get("allowedapplications", []),
        )
    )

    status = _normalize_status(
        body.get("status"),
        "DRAFT",
    )
    stop_mode = _validate_stop_mode(body.get("stop_mode", body.get("stopmode", "BOTH")))

    if not name:
        raise HTTPException(
            status_code=400,
            detail="Exam name is required",
        )

    if duration_minutes is None:
        raise HTTPException(
            status_code=400,
            detail="duration_minutes is required",
        )

    now = datetime.utcnow()

    exam_id = (
        f"EXM-{uuid.uuid4().hex[:8].upper()}"
    )

    exam_doc = {
        "exam_id": exam_id,
        "examid": exam_id,
        "name": name,
        "project_id": project_id,
        "projectid": project_id,
        "project_name": project_name,
        "projectname": project_name,
        "project_name_snapshot": project_name,
        "is_global": is_global_exam,
        "isglobal": is_global_exam,
        "description": description,
        "examiner_id": examiner_id,
        "examinerid": examiner_id,
        "date": date,
        "start_time": start_time,
        "starttime": start_time,
        "end_time": end_time,
        "endtime": end_time,
        "exam_type": schedule["exam_type"],
        "examtype": schedule["examtype"],
        "is_flexible": schedule["is_flexible"],
        "isflexible": schedule["isflexible"],
        "timeframes": schedule["timeframes"],
        "flexible_intervals": schedule["flexible_intervals"],
        "flexibleintervals": schedule["flexibleintervals"],
        "duration_minutes": int(
            duration_minutes
        ),
        "durationminutes": int(
            duration_minutes
        ),
        "time_extension_minutes": 0,
        "timeextensionminutes": 0,
        "session_deadline_at": None,
        "sessiondeadlineat": None,
        "violation_threshold": violation_threshold,
        "violationthreshold": violation_threshold,
        "threshold": violation_threshold,
        "allowed_websites": allowed_websites,
        "allowedwebsites": allowed_websites,
        "allowed_applications": (
            allowed_applications
        ),
        "allowedapplications": (
            allowed_applications
        ),
        "instructions": instructions,
        "status": status,
        "examstatus": status,
        "sessionnumber": 0,
        "session_number": 0,
        "permanentlystopped": False,
        "permanently_stopped": False,
        "stop_mode": stop_mode,
        "stopmode": stop_mode,
        "created_at": now,
        "createdat": now,
        "updated_at": now,
        "updatedat": now,
    }

    await db.exams.insert_one(exam_doc)

    await db.audit_logs.insert_one(
        {
            "log_id": (
                f"AUD-{uuid.uuid4().hex[:8].upper()}"
            ),
            "user_id": examiner_id,
            "userid": examiner_id,
            "exam_id": exam_id,
            "examid": exam_id,
            "action": "CreateExam",
            "reason": f"Created exam {name}",
            "timestamp": now,
        }
    )

    payload = _exam_payload(exam_doc)
    await emit_exam_event("exam_created", payload, examiner_id)
    return payload


@router.get("")
async def get_my_exams(
    current_user=Depends(
        require_role("Examiner", "Interviewer", "Admin")
    ),
):
    db = get_db()

    if current_user.get("role") == "Admin":
        exams = (
            await db.exams.find({})
            .sort("created_at", -1)
            .to_list(None)
        )
    else:
        current_user_id = (
            current_user.get("user_id")
            or current_user.get("userid")
        )

        exams = (
            await db.exams.find(
                {
                    "$or": [
                        {
                            "examiner_id":
                                current_user_id
                        },
                        {
                            "examinerid":
                                current_user_id
                        },
                    ]
                }
            )
            .sort("created_at", -1)
            .to_list(None)
        )

    return [
        _exam_payload(exam)
        for exam in exams
    ]


@router.get("/candidate/upcoming")
async def get_candidate_upcoming(
    current_user=Depends(
        require_role("Candidate", "TemporaryCandidate")
    ),
):
    db = get_db()

    current_user_id = (
        current_user.get("user_id")
        or current_user.get("userid")
    )

    assessments = (
        await db.assessments.find(
            {
                "$or": [
                    {
                        "candidate_id":
                            current_user_id
                    },
                    {
                        "candidateid":
                            current_user_id
                    },
                ]
            }
        )
        .sort("created_at", -1)
        .to_list(None)
    )

    result = []

    for assessment in assessments:
        exam_id = (
            assessment.get("exam_id")
            or assessment.get("examid")
        )

        if not exam_id:
            continue

        exam = await db.exams.find_one(
            _get_exam_query(exam_id)
        )

        if not exam:
            continue

        merged = _merge_exam_assessment(
            exam,
            assessment,
        )
        latest_rejected_request = await db.requests.find_one(
            {
                "$and": [
                    {
                        "$or": [
                            {"assessmentid": merged.get("assessmentid")},
                            {"assessment_id": merged.get("assessment_id")},
                        ]
                    },
                    {"status": "REJECTED"},
                ]
            },
            sort=[("reviewedat", -1), ("reviewed_at", -1), ("createdat", -1)],
        )
        if latest_rejected_request:
            rejection_reason = (
                latest_rejected_request.get("reviewreason")
                or latest_rejected_request.get("review_reason")
                or ""
            )
            merged.update(
                {
                    "lastrequeststatus": "REJECTED",
                    "last_request_status": "REJECTED",
                    "lastrequestreviewreason": rejection_reason,
                    "last_request_review_reason": rejection_reason,
                    "rejectionreason": rejection_reason,
                    "rejection_reason": rejection_reason,
                }
            )
        result.append(merged)

    return result


@router.get("/{exam_id}")
async def get_exam(
    exam_id: str,
    current_user=Depends(
        require_role("Candidate", "TemporaryCandidate", "Examiner", "Interviewer", "Admin")
    ),
):
    db = get_db()

    exam = await db.exams.find_one(
        _get_exam_query(exam_id)
    )

    if not exam:
        raise HTTPException(
            status_code=404,
            detail="Exam not found",
        )

    current_user_id = (
        current_user.get("user_id")
        or current_user.get("userid")
    )

    examiner_id = (
        exam.get("examiner_id")
        or exam.get("examinerid")
    )

    if (
        current_user.get("role") in {"Examiner", "Interviewer"}
        and str(examiner_id)
        != str(current_user_id)
    ):
        raise HTTPException(
            status_code=403,
            detail="Access denied",
        )

    if current_user.get("role") in {"Candidate", "TemporaryCandidate"}:
        assignment = (
            await db.assessments.find_one(
                _get_assessment_query(
                    exam_id,
                    current_user_id,
                )
            )
        )

        if not assignment:
            raise HTTPException(
                status_code=403,
                detail="Access denied",
            )

    return _exam_payload(exam)


@router.patch("/{exam_id}/extend-time")
async def extend_exam_time(exam_id: str, body: dict, current_user=Depends(require_role("Examiner", "Interviewer", "Admin"))):
    db = get_db()
    exam = await _ensure_exam_access(db, exam_id, current_user)
    actor_id = current_user.get("user_id") or current_user.get("userid")
    if _normalize_status(exam.get("status") or exam.get("examstatus")) != "RUNNING":
        raise HTTPException(status_code=409, detail="The session is no longer running. Time can no longer be extended.")
    raw = body.get("minutes", body.get("extension_minutes", body.get("extensionminutes")))
    if raw is None:
        raise HTTPException(status_code=400, detail="minutes is required")
    added = _validate_extension_minutes(raw)
    previous = int(exam.get("timeextensionminutes", exam.get("time_extension_minutes", 0)) or 0)
    total = previous + added
    now = datetime.utcnow()
    deadline = _to_naive_utc(exam.get("sessiondeadlineat", exam.get("session_deadline_at")))
    if not isinstance(deadline, datetime):
        started = _to_naive_utc(exam.get("startedat", exam.get("started_at")))
        base = int(exam.get("durationminutes", exam.get("duration_minutes", 0)) or 0)
        deadline = started + timedelta(minutes=max(0, base)) if isinstance(started, datetime) else now
    new_deadline = max(deadline, now) + timedelta(minutes=added)
    await db.exams.update_one(_get_exam_query(exam_id), {"$set": {
        "time_extension_minutes": total, "timeextensionminutes": total,
        "session_deadline_at": new_deadline, "sessiondeadlineat": new_deadline,
        "updated_at": now, "updatedat": now,
    }})
    source_assignment_id = exam.get("source_assignment_id")
    if source_assignment_id:
        await db.interview_assignments.update_one(
            {"assignment_id": source_assignment_id},
            {"$set": {
                "time_extension_minutes": total,
                "session_deadline_at": new_deadline,
                "updated_at": now,
            }},
        )
    await db.audit_logs.insert_one({
        "log_id": f"AUD-{uuid.uuid4().hex[:8].upper()}", "user_id": actor_id, "userid": actor_id,
        "exam_id": exam_id, "examid": exam_id, "action": "ExtendSessionTime",
        "reason": f"Added {added} minute(s) to the current running session",
        "added_minutes": added, "total_extension_minutes": total,
        "session_number": int(exam.get("sessionnumber", exam.get("session_number", 0)) or 0), "timestamp": now,
    })
    updated = await db.exams.find_one(_get_exam_query(exam_id))
    payload = _exam_payload(updated)
    await emit_exam_event("exam_updated", payload)
    return {"message": f"Added {added} minute(s)", "exam": payload, **payload}


@router.patch("/{exam_id}/reduce-time")
async def reduce_exam_time(exam_id: str, body: dict, current_user=Depends(require_role("Examiner", "Interviewer", "Admin"))):
    db = get_db()
    exam = await _ensure_exam_access(db, exam_id, current_user)
    actor_id = current_user.get("user_id") or current_user.get("userid")
    if _normalize_status(exam.get("status") or exam.get("examstatus")) != "RUNNING":
        raise HTTPException(status_code=409, detail="The session is no longer running. Time can no longer be reduced.")
    raw = body.get("minutes", body.get("reduction_minutes", body.get("reductionminutes")))
    if raw is None:
        raise HTTPException(status_code=400, detail="minutes is required")
    reduced = _validate_extension_minutes(raw)
    now = datetime.utcnow()
    deadline = _to_naive_utc(exam.get("sessiondeadlineat", exam.get("session_deadline_at")))
    if not isinstance(deadline, datetime):
        started = _to_naive_utc(exam.get("startedat", exam.get("started_at")))
        base = int(exam.get("durationminutes", exam.get("duration_minutes", 0)) or 0)
        previous_ext = int(exam.get("timeextensionminutes", exam.get("time_extension_minutes", 0)) or 0)
        if isinstance(started, datetime) and base > 0:
            deadline = started + timedelta(minutes=max(0, base + previous_ext))
    if not isinstance(deadline, datetime):
        raise HTTPException(status_code=409, detail="The current session deadline is unavailable.")
    remaining_seconds = (deadline - now).total_seconds()
    reduction_seconds = reduced * 60
    if remaining_seconds <= 0:
        raise HTTPException(status_code=409, detail="Session time has already ended. Time can no longer be reduced.")
    if reduction_seconds >= remaining_seconds:
        raise HTTPException(status_code=409, detail="Cannot reduce more time than the session currently has remaining.")
    new_deadline = deadline - timedelta(minutes=reduced)
    previous_extension = int(exam.get("timeextensionminutes", exam.get("time_extension_minutes", 0)) or 0)
    net_extension = previous_extension - reduced
    await db.exams.update_one(_get_exam_query(exam_id), {"$set": {
        "time_extension_minutes": net_extension, "timeextensionminutes": net_extension,
        "session_deadline_at": new_deadline, "sessiondeadlineat": new_deadline,
        "updated_at": now, "updatedat": now,
    }})
    source_assignment_id = exam.get("source_assignment_id")
    if source_assignment_id:
        await db.interview_assignments.update_one(
            {"assignment_id": source_assignment_id},
            {"$set": {
                "time_extension_minutes": net_extension,
                "session_deadline_at": new_deadline,
                "updated_at": now,
            }},
        )
    await db.audit_logs.insert_one({
        "log_id": f"AUD-{uuid.uuid4().hex[:8].upper()}", "user_id": actor_id, "userid": actor_id,
        "exam_id": exam_id, "examid": exam_id, "action": "ReduceSessionTime",
        "reason": f"Reduced {reduced} minute(s) from the current running session",
        "reduced_minutes": reduced, "net_time_adjustment_minutes": net_extension,
        "session_number": int(exam.get("sessionnumber", exam.get("session_number", 0)) or 0), "timestamp": now,
    })
    updated = await db.exams.find_one(_get_exam_query(exam_id))
    payload = _exam_payload(updated)
    await emit_exam_event("exam_updated", payload)
    return {"message": f"Reduced {reduced} minute(s)", "exam": payload, **payload}


@router.patch("/{exam_id}/stop-mode")
async def update_stop_mode(exam_id: str, body: dict, current_user=Depends(require_role("Examiner", "Interviewer", "Admin"))):
    db = get_db()
    exam = await _ensure_exam_access(db, exam_id, current_user)
    current_user_id = current_user.get("user_id") or current_user.get("userid")
    status = _normalize_status(exam.get("status") or exam.get("examstatus"))
    if status != "RUNNING":
        raise HTTPException(
            status_code=409,
            detail="The ending mode can only be changed while the exam session is running.",
        )
    deadline = _to_naive_utc(exam.get("sessiondeadlineat", exam.get("session_deadline_at")))
    if isinstance(deadline, datetime) and datetime.utcnow() >= deadline:
        raise HTTPException(
            status_code=409,
            detail="Session time has ended. The ending mode can no longer be changed.",
        )
    raw_mode = body.get("stop_mode", body.get("stopmode"))
    if raw_mode is None:
        raise HTTPException(status_code=400, detail="stop_mode is required")
    stop_mode = _validate_stop_mode(raw_mode)
    previous_mode = _validate_stop_mode(exam.get("stopmode", exam.get("stop_mode", "BOTH")))
    now = datetime.utcnow()
    await db.exams.update_one(_get_exam_query(exam_id), {"$set": {
        "stop_mode": stop_mode, "stopmode": stop_mode,
        "updated_at": now, "updatedat": now,
    }})
    await db.audit_logs.insert_one({
        "log_id": f"AUD-{uuid.uuid4().hex[:8].upper()}",
        "user_id": current_user_id, "userid": current_user_id,
        "exam_id": exam_id, "examid": exam_id,
        "action": "UpdateStopMode",
        "reason": f"Changed session stop mode from {previous_mode} to {stop_mode}",
        "previous_value": previous_mode, "new_value": stop_mode,
        "timestamp": now,
    })
    updated_exam = await db.exams.find_one(_get_exam_query(exam_id))
    payload = _exam_payload(updated_exam)
    await emit_exam_event("exam_updated", payload)
    return {"message": "Session stop mode updated", "exam": payload, **payload}


@router.patch("/{exam_id}/violation-threshold")
async def update_violation_threshold(
    exam_id: str,
    body: dict,
    current_user=Depends(require_role("Examiner", "Interviewer", "Admin")),
):
    db = get_db()
    exam = await _ensure_exam_access(db, exam_id, current_user)
    current_user_id = (
        current_user.get("user_id")
        or current_user.get("userid")
    )

    raw_threshold = body.get(
        "violation_threshold",
        body.get("violationthreshold", body.get("threshold")),
    )
    if raw_threshold is None:
        raise HTTPException(
            status_code=400,
            detail="violation_threshold is required",
        )

    violation_threshold = _validate_violation_threshold(raw_threshold)
    previous_threshold = _validate_violation_threshold(
        exam.get(
            "violationthreshold",
            exam.get("violation_threshold", exam.get("threshold", 10)),
        )
    )
    now = datetime.utcnow()

    await db.exams.update_one(
        _get_exam_query(exam_id),
        {
            "$set": {
                "violation_threshold": violation_threshold,
                "violationthreshold": violation_threshold,
                "threshold": violation_threshold,
                "updated_at": now,
                "updatedat": now,
            }
        },
    )

    await db.assessments.update_many(
        {
            "$or": [
                {"exam_id": exam_id},
                {"examid": exam_id},
            ]
        },
        {
            "$set": {
                "violation_threshold": violation_threshold,
                "violationthreshold": violation_threshold,
                "updated_at": now,
                "updatedat": now,
            }
        },
    )

    await db.audit_logs.insert_one(
        {
            "log_id": f"AUD-{uuid.uuid4().hex[:8].upper()}",
            "user_id": current_user_id,
            "userid": current_user_id,
            "exam_id": exam_id,
            "examid": exam_id,
            "action": "UpdateViolationThreshold",
            "reason": (
                f"Changed violation threshold from "
                f"{previous_threshold} to {violation_threshold}"
            ),
            "previous_value": previous_threshold,
            "new_value": violation_threshold,
            "timestamp": now,
        }
    )

    updated_exam = await db.exams.find_one(_get_exam_query(exam_id))
    payload = _exam_payload(updated_exam)
    await emit_exam_event("exam_updated", payload)

    return {
        "message": "Violation threshold updated",
        "exam": payload,
        **payload,
    }


@router.patch("/{exam_id}/start")
async def start_exam(
    exam_id: str,
    current_user=Depends(require_role("Examiner", "Interviewer", "Admin")),
):
    db = get_db()
    current_user_id = current_user.get("user_id") or current_user.get("userid")
    exam = await _ensure_exam_access(db, exam_id, current_user)
    status = _normalize_status(exam.get("status") or exam.get("examstatus"))
    multi_session = is_multi_session_exam(exam)
    if status == "STOPPED" or bool(exam.get("permanentlystopped", exam.get("permanently_stopped", False))):
        raise HTTPException(status_code=400, detail="This exam was permanently stopped and cannot be started again")
    if status == "RUNNING":
        raise HTTPException(status_code=400, detail="The exam is already running")
    if status == "COMPLETED" and not multi_session:
        raise HTTPException(status_code=400, detail="A completed single-session exam cannot be restarted")
    if status not in {"DRAFT", "PUBLISHED", "SCHEDULED", "COMPLETED"}:
        raise HTTPException(status_code=400, detail=f"Exam cannot be started while status is {status}")
    current_session = int(exam.get("sessionnumber", exam.get("session_number", 0)) or 0)
    next_session = current_session + 1 if multi_session else 1
    now = datetime.utcnow()
    base_duration_minutes = int(exam.get("durationminutes", exam.get("duration_minutes", 0)) or 0)
    session_deadline_at = now + timedelta(minutes=max(0, base_duration_minutes))
    await db.exams.update_one(
        _get_exam_query(exam_id),
        {"$set": {
            "status": "RUNNING", "examstatus": "RUNNING",
            "sessionnumber": next_session, "session_number": next_session,
            "started_at": now, "startedat": now,
            "time_extension_minutes": 0, "timeextensionminutes": 0,
            "session_deadline_at": session_deadline_at, "sessiondeadlineat": session_deadline_at,
            "updated_at": now, "updatedat": now,
        }},
    )
    if multi_session:
        await db.assessments.update_many(
            {
                "$and": [
                    {"$or": [{"exam_id": exam_id}, {"examid": exam_id}]},
                    {"isfinalized": {"$ne": True}},
                    {"is_finalized": {"$ne": True}},
                    {"finalstatus": {"$nin": ["COMPLETED", "TERMINATED", "LOCKED"]}},
                    {"final_status": {"$nin": ["COMPLETED", "TERMINATED", "LOCKED"]}},
                ]
            },
            {"$set": {
                "requiresreentryapproval": False, "requires_reentry_approval": False,
                "reentryapprovalconsumed": False, "reentry_approval_consumed": False,
                "activesessionid": None, "active_session_id": None,
                "lastheartbeatat": None, "last_heartbeat_at": None,
                "updatedat": now, "updated_at": now,
            }}
        )
    await db.audit_logs.insert_one({
        "log_id": f"AUD-{uuid.uuid4().hex[:8].upper()}",
        "user_id": current_user_id, "userid": current_user_id,
        "exam_id": exam_id, "examid": exam_id,
        "action": "StartNextSession" if multi_session and current_session else "StartExam",
        "reason": "Multi-session exam session started" if multi_session else "Exam manually started",
        "timestamp": now,
    })
    updated_exam = await db.exams.find_one(_get_exam_query(exam_id))
    payload = _exam_payload(updated_exam)
    await emit_exam_event("exam_started", payload)
    await emit_exam_event("exam_updated", payload)
    return {"message": "Exam started", "exam": payload, **payload}


async def _end_exam_run(db, exam: dict, exam_id: str, actor_id: str, automatic: bool = False):
    multi_session = is_multi_session_exam(exam)
    session_number = int(exam.get("sessionnumber", exam.get("session_number", 0)) or 0)
    now = datetime.utcnow()
    await db.exams.update_one(_get_exam_query(exam_id), {"$set": {
        "status": "COMPLETED", "examstatus": "COMPLETED",
        "ended_at": now, "endedat": now, "updated_at": now, "updatedat": now,
    }})
    assessments = await db.assessments.find({"$or": [{"exam_id": exam_id}, {"examid": exam_id}]}).to_list(None)
    for assessment in assessments:
        if multi_session and not participated_in_current_session(assessment, session_number):
            continue
        if is_assessment_finalized(assessment):
            continue
        await db.assessments.update_one({"_id": assessment["_id"]}, {"$set": {
            "status": "COMPLETED", "assessmentstatus": "COMPLETED", "assessment_status": "COMPLETED",
            "final_status": "COMPLETED", "finalstatus": "COMPLETED",
            "isfinalized": True, "is_finalized": True,
            "threshold_reached": False, "thresholdreached": False,
            "finalizedreason": "SESSION_TIMER_ENDED" if automatic else "EXAM_ENDED",
            "finalized_reason": "SESSION_TIMER_ENDED" if automatic else "EXAM_ENDED",
            "finalizedat": now, "finalized_at": now,
            "activesessionid": None, "active_session_id": None,
            "waitingsessionid": None, "waiting_session_id": None,
            "exit_time": now, "exittime": now,
            "attendance_left_at": now, "attendanceleftat": now,
            "updated_at": now, "updatedat": now,
        }})
    await db.audit_logs.insert_one({
        "log_id": f"AUD-{uuid.uuid4().hex[:8].upper()}", "user_id": actor_id, "userid": actor_id,
        "exam_id": exam_id, "examid": exam_id,
        "action": "AutoEndSession" if automatic and multi_session else "AutoEndExam" if automatic else "EndSession" if multi_session else "EndExam",
        "reason": "Current session timer expired" if automatic else "Current multi-session run ended" if multi_session else "Exam manually ended",
        "timestamp": now,
    })
    updated_exam = await db.exams.find_one(_get_exam_query(exam_id))
    payload = _exam_payload(updated_exam)
    await emit_exam_event("exam_updated", payload)
    updated_assessments = await db.assessments.find({"$or": [{"exam_id": exam_id}, {"examid": exam_id}]}).to_list(None)
    for item in updated_assessments:
        await emit_assessment_event("assessment_updated", _assessment_payload(item))
    return {"message": "Current session ended" if multi_session else "Exam ended", "exam": payload, **payload}


@router.patch("/{exam_id}/end")
async def end_exam(exam_id: str, current_user=Depends(require_role("Examiner", "Interviewer", "Admin"))):
    db = get_db()
    current_user_id = current_user.get("user_id") or current_user.get("userid")
    exam = await _ensure_exam_access(db, exam_id, current_user)
    status = _normalize_status(exam.get("status") or exam.get("examstatus"))
    if status != "RUNNING":
        raise HTTPException(status_code=400, detail="Only a running exam can be ended")
    stop_mode = _validate_stop_mode(exam.get("stopmode", exam.get("stop_mode", "BOTH")))
    if stop_mode == "AUTOMATIC":
        raise HTTPException(status_code=403, detail="This exam is configured for automatic session ending only")
    return await _end_exam_run(db, exam, exam_id, current_user_id, automatic=False)


@router.patch("/{exam_id}/auto-end")
async def auto_end_exam(
    exam_id: str,
    current_user=Depends(require_role("Candidate", "TemporaryCandidate")),
):
    """End the current run at timer expiry without permanently stopping the exam."""
    db = get_db()
    candidate_id = current_user.get("user_id") or current_user.get("userid")
    exam = await db.exams.find_one(_get_exam_query(exam_id))
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    assignment = await db.assessments.find_one(_get_assessment_query(exam_id, candidate_id))
    if not assignment:
        raise HTTPException(status_code=403, detail="Access denied")
    stop_mode = _validate_stop_mode(exam.get("stopmode", exam.get("stop_mode", "BOTH")))
    if stop_mode == "MANUAL":
        raise HTTPException(status_code=403, detail="This exam is configured for manual session ending")
    status = _normalize_status(exam.get("status") or exam.get("examstatus"))
    if status != "RUNNING":
        payload = _exam_payload(exam)
        return {"message": "Session is already ended", "exam": payload, **payload}
    examiner_id = exam.get("examiner_id") or exam.get("examinerid")
    return await _end_exam_run(
        db=db,
        exam=exam,
        exam_id=exam_id,
        actor_id=examiner_id,
        automatic=True,
    )


@router.patch("/{exam_id}/stop")
async def stop_exam(exam_id: str, current_user=Depends(require_role("Examiner", "Interviewer", "Admin"))):
    db = get_db()
    current_user_id = current_user.get("user_id") or current_user.get("userid")
    exam = await _ensure_exam_access(db, exam_id, current_user)
    if not is_multi_session_exam(exam):
        raise HTTPException(status_code=400, detail="Only a multi-session exam can be permanently stopped")
    status = _normalize_status(exam.get("status") or exam.get("examstatus"))
    if bool(exam.get("permanentlystopped", exam.get("permanently_stopped", False))):
        raise HTTPException(status_code=400, detail="This exam is already permanently completed")
    now = datetime.utcnow()
    await db.exams.update_one(_get_exam_query(exam_id), {"$set": {
        "status": "COMPLETED", "examstatus": "COMPLETED",
        "permanentlystopped": True, "permanently_stopped": True,
        "stoppedat": now, "stopped_at": now, "updatedat": now, "updated_at": now,
    }})
    await db.audit_logs.insert_one({
        "log_id": f"AUD-{uuid.uuid4().hex[:8].upper()}", "user_id": current_user_id, "userid": current_user_id,
        "exam_id": exam_id, "examid": exam_id, "action": "StopExam",
        "reason": "Multi-session exam permanently stopped", "timestamp": now,
    })
    updated_exam = await db.exams.find_one(_get_exam_query(exam_id))
    payload = _exam_payload(updated_exam)
    await emit_exam_event("exam_updated", payload)
    return {"message": "Exam completed permanently", "exam": payload, **payload}


def _shared_report_snapshot(exam: dict, assessment: dict, candidate: dict, violations: list[dict]) -> dict:
    start_time = assessment.get("activetime") or assessment.get("active_time") or assessment.get("jointime") or assessment.get("join_time")
    end_time = assessment.get("exittime") or assessment.get("exit_time") or assessment.get("finalizedat") or assessment.get("finalized_at")
    return {
        "assessment_name": exam.get("name") or exam.get("examname") or "Assessment",
        "candidate_name": candidate.get("name") or assessment.get("candidate_id") or assessment.get("candidateid"),
        "candidate_id": assessment.get("candidate_id") or assessment.get("candidateid"),
        "start_time": start_time,
        "end_time": end_time,
        "final_status": _normalize_status(assessment.get("finalstatus") or assessment.get("final_status") or assessment.get("assessmentstatus") or assessment.get("assessment_status") or assessment.get("status"), "ASSIGNED"),
        "credibility_score": int(assessment.get("credibility_score", assessment.get("credibilityscore", 100)) or 0),
        "violation_count": int(assessment.get("violation_count", assessment.get("violationcount", len(violations))) or 0),
        "violation_limit": int(exam.get("violation_threshold", exam.get("violationthreshold", 10)) or 10),
        "violations": [{
            "violation_id": item.get("violation_id") or item.get("violationid"),
            "violationid": item.get("violationid") or item.get("violation_id"),
            "type": item.get("type") or item.get("detail") or "Violation",
            "message": item.get("message") or item.get("detail") or "Violation recorded",
            "timestamp": item.get("createdat") or item.get("created_at") or item.get("timestamp"),
            "evidence_available": bool(
                item.get("evidenceavailable") or item.get("evidence_available")
                or item.get("evidenceobject") or item.get("evidence_object")
                or item.get("screenshotpath") or item.get("screenshot_path")
            ),
            "evidenceavailable": bool(
                item.get("evidenceavailable") or item.get("evidence_available")
                or item.get("evidenceobject") or item.get("evidence_object")
                or item.get("screenshotpath") or item.get("screenshot_path")
            ),
        } for item in violations],
    }


@router.post("/{exam_id}/assessments/{assessment_id}/share-report")
async def share_individual_assessment_report(exam_id: str, assessment_id: str, current_user=Depends(require_role("Examiner", "Interviewer", "Admin"))):
    db = get_db()
    exam = await _ensure_exam_access(db, exam_id, current_user)
    assessment = await db.assessments.find_one({"$and": [
        {"$or": [{"assessment_id": assessment_id}, {"assessmentid": assessment_id}]},
        {"$or": [{"exam_id": exam_id}, {"examid": exam_id}]},
    ]})
    if not assessment:
        raise HTTPException(status_code=404, detail="Candidate assessment not found")
    candidate_id = str(assessment.get("candidate_id") or assessment.get("candidateid") or "")
    candidate = await db.users.find_one(_get_user_query(candidate_id))
    if not candidate or candidate.get("role") != "Candidate":
        raise HTTPException(status_code=404, detail="Candidate account not found")
    existing_share = await db.shared_assessment_reports.find_one({"$and": [
        {"$or": [{"exam_id": exam_id}, {"examid": exam_id}]},
        {"$or": [{"assessment_id": assessment_id}, {"assessmentid": assessment_id}]},
        {"$or": [{"candidate_id": candidate_id}, {"candidateid": candidate_id}]},
        {"status": "SHARED"},
    ]}, sort=[("shared_at", 1), ("sharedat", 1)])
    if existing_share:
        original_share_id = existing_share.get("share_id") or existing_share.get("shareid")
        original_shared_at = existing_share.get("shared_at") or existing_share.get("sharedat")
        await db.assessments.update_one({"_id": assessment["_id"]}, {"$set": {
            "report_shared": True, "reportshared": True,
            "report_shared_at": original_shared_at, "reportsharedat": original_shared_at,
            "report_share_id": original_share_id, "reportshareid": original_share_id,
        }})
        return {"message": "Report was already shared with the candidate", "share_id": original_share_id, "shared_at": original_shared_at, "already_shared": True, "email_sent": False}
    violations = await db.violations.find({"$or": [{"assessment_id": assessment_id}, {"assessmentid": assessment_id}]}).sort([("createdat", 1), ("created_at", 1), ("timestamp", 1)]).to_list(None)
    now = datetime.utcnow()
    share_id = f"SHR-{uuid.uuid4().hex[:8].upper()}"
    actor_id = current_user.get("user_id") or current_user.get("userid")
    snapshot = _shared_report_snapshot(exam, assessment, candidate, violations)
    share_doc = {
        "share_id": share_id, "shareid": share_id,
        "exam_id": exam_id, "examid": exam_id,
        "assessment_id": assessment_id, "assessmentid": assessment_id,
        "candidate_id": candidate_id, "candidateid": candidate_id,
        "shared_by": actor_id, "sharedby": actor_id,
        "shared_at": now, "sharedat": now,
        "status": "SHARED", "channel": "IN_APP", "snapshot": snapshot,
        "view_count": 0, "viewcount": 0, "last_viewed_at": None, "lastviewedat": None,
    }
    await db.shared_assessment_reports.insert_one(share_doc)
    await db.assessments.update_one({"_id": assessment["_id"]}, {"$set": {
        "report_shared": True, "reportshared": True,
        "report_shared_at": now, "reportsharedat": now,
        "report_share_id": share_id, "reportshareid": share_id,
        "updated_at": now, "updatedat": now,
    }})
    await log_audit(actor_id, "ShareAssessmentReport", "Shared individual assessment report in-app", exam_id, assessment_id, f"share_id={share_id}; channel=IN_APP", candidate_id, {"share_id": share_id, "channel": "IN_APP", "status": "SUCCESS"})
    await emit_assessment_event("assessment_report_shared", {
        "candidate_id": candidate_id,
        "candidateid": candidate_id,
        "assessment_id": assessment_id,
        "assessmentid": assessment_id,
        "exam_id": exam_id,
        "examid": exam_id,
        "share_id": share_id,
        "shareid": share_id,
        "shared_at": now,
        "sharedat": now,
        "snapshot": snapshot,
    })
    email_sent = False
    if candidate.get("email"):
        try:
            await send_assessment_report_shared_email(candidate.get("email"), candidate.get("name") or candidate_id, exam)
            email_sent = True
        except Exception:
            logger.exception("Shared report notification email failed for %s", candidate_id)
    return {"message": "Report shared securely with the candidate", "share_id": share_id, "shared_at": now, "already_shared": False, "email_sent": email_sent}


@router.get("/candidate/shared-reports")
async def get_candidate_shared_reports(current_user=Depends(require_role("Candidate", "TemporaryCandidate"))):
    db = get_db()
    candidate_id = current_user.get("user_id") or current_user.get("userid")
    rows = await db.shared_assessment_reports.find({"$or": [{"candidate_id": candidate_id}, {"candidateid": candidate_id}], "status": "SHARED"}).sort("shared_at", -1).to_list(None)
    return [{
        "share_id": row.get("share_id") or row.get("shareid"),
        "exam_id": row.get("exam_id") or row.get("examid"),
        "assessment_id": row.get("assessment_id") or row.get("assessmentid"),
        "shared_at": row.get("shared_at") or row.get("sharedat"),
        "shared_by": row.get("shared_by") or row.get("sharedby"),
        "status": row.get("status"),
        "snapshot": row.get("snapshot") or {},
        "viewed_at": row.get("last_viewed_at") or row.get("lastviewedat"),
    } for row in rows]


@router.get("/candidate/shared-reports/{share_id}")
async def get_candidate_shared_report(share_id: str, current_user=Depends(require_role("Candidate", "TemporaryCandidate"))):
    db = get_db()
    candidate_id = current_user.get("user_id") or current_user.get("userid")
    row = await db.shared_assessment_reports.find_one({"$and": [
        {"$or": [{"share_id": share_id}, {"shareid": share_id}]},
        {"$or": [{"candidate_id": candidate_id}, {"candidateid": candidate_id}]},
        {"status": "SHARED"},
    ]})
    if not row:
        raise HTTPException(status_code=404, detail="Shared report not found")
    now = datetime.utcnow()
    await db.shared_assessment_reports.update_one({"_id": row["_id"]}, {"$set": {"last_viewed_at": now, "lastviewedat": now}, "$inc": {"view_count": 1, "viewcount": 1}})
    await log_audit(candidate_id, "ViewSharedAssessmentReport", "Candidate viewed shared assessment report", row.get("exam_id") or row.get("examid"), row.get("assessment_id") or row.get("assessmentid"), f"share_id={share_id}", candidate_id, {"share_id": share_id})
    return {"share_id": share_id, "shared_at": row.get("shared_at") or row.get("sharedat"), "snapshot": row.get("snapshot") or {}}


@router.get("/{exam_id}/cumulative-report")
async def get_exam_cumulative_report(
    exam_id: str,
    current_user=Depends(require_role("Examiner", "Interviewer", "Admin")),
):
    """Return an authorized cumulative assessment report for every assigned candidate."""
    db = get_db()
    exam = await _ensure_exam_access(db, exam_id, current_user)
    assessment_query = {"$or": [{"exam_id": exam_id}, {"examid": exam_id}]}
    assessments = await db.assessments.find(assessment_query).to_list(None)
    shared_reports = await db.shared_assessment_reports.find({"$and": [assessment_query, {"status": "SHARED"}]}).sort([("shared_at", 1), ("sharedat", 1)]).to_list(None)
    shares_by_assessment = {}
    for shared_report in shared_reports:
        shared_assessment_id = str(shared_report.get("assessment_id") or shared_report.get("assessmentid") or "")
        if shared_assessment_id and shared_assessment_id not in shares_by_assessment:
            shares_by_assessment[shared_assessment_id] = shared_report

    candidate_ids = list({
        str(item.get("candidate_id") or item.get("candidateid") or "").strip()
        for item in assessments
        if item.get("candidate_id") or item.get("candidateid")
    })
    users = []
    if candidate_ids:
        users = await db.users.find({
            "$or": [
                {"user_id": {"$in": candidate_ids}},
                {"userid": {"$in": candidate_ids}},
            ]
        }).to_list(None)
    users_by_id = {
        str(user.get("user_id") or user.get("userid") or ""): user
        for user in users
    }

    violations = await db.violations.find(assessment_query).sort([
        ("createdat", 1), ("created_at", 1), ("timestamp", 1)
    ]).to_list(None)
    violations_by_assessment = {}
    for violation in violations:
        assessment_id = str(
            violation.get("assessment_id") or violation.get("assessmentid") or ""
        )
        violations_by_assessment.setdefault(assessment_id, []).append(violation)

    candidate_rows = []
    for assessment in assessments:
        assessment_id = str(
            assessment.get("assessment_id") or assessment.get("assessmentid") or ""
        )
        candidate_id = str(
            assessment.get("candidate_id") or assessment.get("candidateid") or ""
        )
        user = users_by_id.get(candidate_id, {})
        candidate_violations = violations_by_assessment.get(assessment_id, [])
        normalized_violations = []
        for violation in candidate_violations:
            timestamp = (
                violation.get("createdat")
                or violation.get("created_at")
                or violation.get("timestamp")
            )
            normalized_violations.append({
                "violationid": violation.get("violationid") or violation.get("violation_id"),
                "violation_id": violation.get("violation_id") or violation.get("violationid"),
                "type": violation.get("type") or violation.get("detail") or "Violation",
                "detail": violation.get("detail") or violation.get("type") or "Violation",
                "message": violation.get("message") or violation.get("detail") or "Violation recorded",
                "timestamp": timestamp,
                "risk_score": violation.get("risk_score", violation.get("riskscore", 0)),
            })

        start_time = (
            assessment.get("activetime")
            or assessment.get("active_time")
            or assessment.get("jointime")
            or assessment.get("join_time")
        )
        end_time = (
            assessment.get("exittime")
            or assessment.get("exit_time")
            or assessment.get("finalizedat")
            or assessment.get("finalized_at")
        )
        status = _normalize_status(
            assessment.get("finalstatus")
            or assessment.get("final_status")
            or assessment.get("assessmentstatus")
            or assessment.get("assessment_status")
            or assessment.get("status"),
            "ASSIGNED",
        )
        confirmed_count = int(
            assessment.get(
                "violation_count",
                assessment.get("violationcount", len(normalized_violations)),
            )
            or 0
        )
        credibility_score = int(
            assessment.get(
                "credibility_score",
                assessment.get("credibilityscore", 100),
            )
            or 0
        )
        existing_share = shares_by_assessment.get(assessment_id, {})
        report_shared_at = assessment.get("report_shared_at") or assessment.get("reportsharedat") or existing_share.get("shared_at") or existing_share.get("sharedat")
        report_share_id = assessment.get("report_share_id") or assessment.get("reportshareid") or existing_share.get("share_id") or existing_share.get("shareid")
        report_shared = bool(assessment.get("report_shared") or assessment.get("reportshared") or report_share_id)
        candidate_rows.append({
            "assessmentid": assessment_id,
            "assessment_id": assessment_id,
            "candidateid": candidate_id,
            "candidate_id": candidate_id,
            "candidatename": user.get("name") or candidate_id,
            "candidate_name": user.get("name") or candidate_id,
            "candidateemail": user.get("email") or "",
            "candidate_email": user.get("email") or "",
            "starttime": start_time,
            "start_time": start_time,
            "endtime": end_time,
            "end_time": end_time,
            "status": status,
            "credibilityscore": credibility_score,
            "credibility_score": credibility_score,
            "violationcount": confirmed_count,
            "violation_count": confirmed_count,
            "report_shared": report_shared,
            "reportshared": report_shared,
            "report_shared_at": report_shared_at,
            "reportsharedat": report_shared_at,
            "report_share_id": report_share_id,
            "reportshareid": report_share_id,
            "violations": normalized_violations,
        })

    total_violations = sum(row["violationcount"] for row in candidate_rows)
    candidates_with_start = [row["starttime"] for row in candidate_rows if row["starttime"]]
    candidates_with_end = [row["endtime"] for row in candidate_rows if row["endtime"]]
    return {
        "exam": _exam_payload(exam),
        "summary": {
            "total_candidates": len(candidate_rows),
            "total_violations": total_violations,
            "average_credibility": round(
                sum(row["credibilityscore"] for row in candidate_rows) / len(candidate_rows)
            ) if candidate_rows else 0,
            "started_at": min(candidates_with_start) if candidates_with_start else exam.get("startedat", exam.get("started_at")),
            "ended_at": max(candidates_with_end) if candidates_with_end else exam.get("endedat", exam.get("ended_at")),
        },
        "candidates": candidate_rows,
    }


@router.get("/{exam_id}/attendance")
async def get_exam_attendance(exam_id: str, current_user=Depends(require_role("Examiner", "Interviewer", "Admin"))):
    db = get_db()
    exam = await _ensure_exam_access(db, exam_id, current_user)
    query = {"$or": [{"exam_id": exam_id}, {"examid": exam_id}]}
    assessments = await db.assessments.find(query).to_list(None)
    candidate_ids = [str(item.get("candidate_id") or item.get("candidateid") or "") for item in assessments]
    users = await db.users.find({"$or": [{"user_id": {"$in": candidate_ids}}, {"userid": {"$in": candidate_ids}}]}).to_list(None) if candidate_ids else []
    users_by_id = {str(user.get("user_id") or user.get("userid") or ""): user for user in users}

    frames = exam.get("timeframes") or exam.get("flexibleintervals") or exam.get("flexible_intervals") or []
    multi = is_multi_session_exam(exam)
    session_count = max(1, len(frames) if multi else 1)
    sessions = [
        {
            "session_number": number,
            "session_name": f"Session {number}",
            "timeframe": frames[number - 1] if number <= len(frames) else None,
            "attended_count": 0,
            "attended_candidates": [],
        }
        for number in range(1, session_count + 1)
    ]

    start_logs = await db.audit_logs.find({
        "$and": [
            {"$or": [{"exam_id": exam_id}, {"examid": exam_id}]},
            {"action": {"$in": ["StartExam", "StartNextSession"]}},
        ]
    }).sort("timestamp", 1).to_list(None)
    session_starts = [
        (min(index, session_count), row.get("timestamp"))
        for index, row in enumerate(start_logs, start=1)
        if isinstance(row.get("timestamp"), datetime)
    ]

    def saved_session_number(document: dict) -> int:
        for key in (
            "attendance_session_number", "attendancesessionnumber",
            "attended_session_number", "attendedsessionnumber",
            "enteredexamsession", "entered_exam_session",
        ):
            value = document.get(key)
            if value in (None, ""):
                continue
            try:
                number = int(value)
            except (TypeError, ValueError):
                continue
            if 1 <= number <= session_count:
                return number
        return 0

    def infer_session_number(document: dict, joined_at) -> int:
        number = saved_session_number(document)
        if number:
            return number
        if isinstance(joined_at, datetime):
            candidates = [number for number, started_at in session_starts if started_at <= joined_at]
            if candidates:
                return candidates[-1]
            current = int(exam.get("sessionnumber", exam.get("session_number", 0)) or 0)
            if 1 <= current <= session_count:
                return current
            if session_count == 1:
                return 1
        return 0

    never_attended = []
    for assessment in assessments:
        candidate_id = str(assessment.get("candidate_id") or assessment.get("candidateid") or "")
        user = users_by_id.get(candidate_id, {})
        joined_at = (
            assessment.get("attendance_joined_at")
            or assessment.get("attendancejoinedat")
            or assessment.get("activetime")
            or assessment.get("active_time")
        )
        left_at = (
            assessment.get("attendance_left_at")
            or assessment.get("attendanceleftat")
            or assessment.get("exittime")
            or assessment.get("exit_time")
            or assessment.get("finalizedat")
            or assessment.get("finalized_at")
        )
        session_number = infer_session_number(assessment, joined_at)
        attended = bool(joined_at and 1 <= session_number <= session_count)

        if attended and not saved_session_number(assessment):
            await db.assessments.update_one(
                {"_id": assessment["_id"]},
                {"$set": {
                    "attendance_recorded": True,
                    "attendancerecorded": True,
                    "attendance_session_number": session_number,
                    "attendancesessionnumber": session_number,
                    "attended_session_number": session_number,
                    "attendedsessionnumber": session_number,
                    "enteredexamsession": session_number,
                    "entered_exam_session": session_number,
                    "attendance_joined_at": joined_at,
                    "attendancejoinedat": joined_at,
                    "attendance_left_at": left_at,
                    "attendanceleftat": left_at,
                }},
            )

        row = {
            "assessment_id": assessment.get("assessment_id") or assessment.get("assessmentid"),
            "candidate_id": candidate_id,
            "candidate_name": user.get("name") or candidate_id,
            "candidate_email": user.get("email") or "",
            "status": _normalize_status(
                assessment.get("finalstatus")
                or assessment.get("final_status")
                or assessment.get("assessmentstatus")
                or assessment.get("assessment_status")
                or assessment.get("status"),
                "ASSIGNED",
            ),
            "attended": attended,
            "session_number": session_number if attended else None,
            "joined_at": joined_at,
            "left_at": left_at,
            "participation_seconds": _duration_seconds(joined_at, left_at),
        }
        if attended:
            sessions[session_number - 1]["attended_candidates"].append(row)
        else:
            never_attended.append(row)

    for session in sessions:
        session["attended_count"] = len(session["attended_candidates"])

    return {
        "exam_id": exam_id,
        "exam_type": "MULTI_SESSION" if multi else "SINGLE_SESSION",
        "total_assigned": len(assessments),
        "total_attended": sum(item["attended_count"] for item in sessions),
        "never_attended_count": len(never_attended),
        "sessions": sessions,
        "never_attended_candidates": never_attended,
    }


@router.get("/{exam_id}/assessments")
async def get_exam_assessments(
    exam_id: str,
    current_user=Depends(
        require_role("Examiner", "Interviewer", "Admin")
    ),
):
    db = get_db()

    await _ensure_exam_access(
        db,
        exam_id,
        current_user,
    )

    assessments = await db.assessments.find(
        {
            "$or": [
                {"exam_id": exam_id},
                {"examid": exam_id},
            ]
        }
    ).to_list(None)

    result = []

    for assessment in assessments:
        candidate_id = (
            assessment.get("candidate_id")
            or assessment.get("candidateid")
        )

        user = await db.users.find_one(
            _get_user_query(candidate_id)
        )

        assessment_status = _normalize_status(
            assessment.get("status")
            or assessment.get(
                "assessmentstatus"
            ),
            "ASSIGNED",
        )

        result.append(
            {
                "assessment_id": (
                    assessment.get(
                        "assessment_id"
                    )
                    or assessment.get(
                        "assessmentid"
                    )
                ),
                "assessmentid": (
                    assessment.get(
                        "assessment_id"
                    )
                    or assessment.get(
                        "assessmentid"
                    )
                ),
                "candidate_id": candidate_id,
                "candidateid": candidate_id,
                "candidate_name": (
                    user.get("name")
                    if user
                    else candidate_id
                ),
                "candidate_email": (
                    user.get("email")
                    if user
                    else ""
                ),
                "status": assessment_status,
                "assessmentstatus": (
                    assessment_status
                ),
                "assessment_status": assessment_status,
                "final_status": assessment.get("final_status") or assessment.get("finalstatus") or "",
                "finalstatus": assessment.get("finalstatus") or assessment.get("final_status") or "",
                "finalized_reason": assessment.get("finalized_reason") or assessment.get("finalizedreason") or "",
                "finalizedreason": assessment.get("finalizedreason") or assessment.get("finalized_reason") or "",
                "is_finalized": bool(assessment.get("is_finalized", assessment.get("isfinalized", False))),
                "isfinalized": bool(assessment.get("isfinalized", assessment.get("is_finalized", False))),
                "threshold_reached": bool(assessment.get("threshold_reached", assessment.get("thresholdreached", False))),
                "thresholdreached": bool(assessment.get("thresholdreached", assessment.get("threshold_reached", False))),
                "violation_count": (
                    assessment.get(
                        "violation_count",
                        assessment.get(
                            "violationcount",
                            0,
                        ),
                    )
                ),
                "risk_score": (
                    assessment.get(
                        "risk_score",
                        assessment.get(
                            "riskscore",
                            0,
                        ),
                    )
                ),
                "credibility_score": (
                    assessment.get(
                        "credibility_score",
                        assessment.get(
                            "credibilityscore",
                            100,
                        ),
                    )
                ),
                "warning_count": (
                    assessment.get(
                        "warning_count",
                        assessment.get(
                            "warningcount",
                            0,
                        ),
                    )
                ),
                "attendance_status": (
                    assessment.get(
                        "attendance_status",
                        assessment.get(
                            "attendancestatus",
                            "",
                        ),
                    )
                ),
            }
        )

    return result


@router.delete("/{exam_id}/assign/{candidate_id}")
async def unassign_candidate(
    exam_id: str,
    candidate_id: str,
    current_user=Depends(
        require_role("Examiner", "Interviewer", "Admin")
    ),
):
    db = get_db()

    exam_id = str(exam_id or "").strip()
    candidate_id = str(
        candidate_id or ""
    ).strip()

    if not exam_id:
        raise HTTPException(
            status_code=400,
            detail="exam_id is required",
        )

    if not candidate_id:
        raise HTTPException(
            status_code=400,
            detail="candidate_id is required",
        )

    exam = await _ensure_exam_access(
        db,
        exam_id,
        current_user,
    )

    candidate = await db.users.find_one(
        _get_user_query(candidate_id)
    )

    assessment = (
        await db.assessments.find_one(
            _get_assessment_query(
                exam_id,
                candidate_id,
            )
        )
    )

    if not assessment:
        raise HTTPException(
            status_code=404,
            detail=(
                "Candidate assignment was not found."
            ),
        )

    assessment_id = (
        assessment.get("assessment_id")
        or assessment.get("assessmentid")
    )

    result = (
        await db.assessments.delete_one(
            {
                "_id": assessment["_id"],
            }
        )
    )

    if result.deleted_count != 1:
        raise HTTPException(
            status_code=500,
            detail=(
                "Failed to remove candidate assignment."
            ),
        )

    current_user_id = (
        current_user.get("user_id")
        or current_user.get("userid")
    )

    now = datetime.utcnow()

    await db.audit_logs.insert_one(
        {
            "log_id": (
                f"AUD-"
                f"{uuid.uuid4().hex[:8].upper()}"
            ),
            "user_id": current_user_id,
            "userid": current_user_id,
            "exam_id": exam_id,
            "examid": exam_id,
            "assessment_id": assessment_id,
            "assessmentid": assessment_id,
            "candidate_id": candidate_id,
            "candidateid": candidate_id,
            "action": "UnassignCandidate",
            "reason": (
                f"Removed candidate "
                f"{(candidate or {}).get('name') or candidate_id} from exam "
                f"{exam.get('name') or exam_id}"
            ),
            "timestamp": now,
        }
    )

    email_sent = False
    email_error = None
    candidate_email = (candidate or {}).get("email", "")
    if candidate_email:
        try:
            await send_exam_removal_email(
                candidate_email=candidate_email,
                candidate_name=(candidate or {}).get("name", candidate_id),
                exam=exam,
            )
            email_sent = True
        except Exception as exc:
            email_error = str(exc)
            logger.exception("Removal email failed for candidate %s and exam %s", candidate_id, exam_id)
    else:
        email_error = "Candidate email address is unavailable"
        logger.warning("No email available for removed candidate %s", candidate_id)

    removed_payload = _assessment_payload(assessment)
    await emit_assessment_event("assessment_removed", removed_payload)
    return {
        "email_sent": email_sent,
        "email_error": email_error,
        "message": (
            "Candidate removed successfully."
        ),
        "exam_id": exam_id,
        "examid": exam_id,
        "candidate_id": candidate_id,
        "candidateid": candidate_id,
        "assessment_id": assessment_id,
        "assessmentid": assessment_id,
    }


@router.post("/{exam_id}/remove-candidates")
async def remove_candidates_bulk(
    exam_id: str,
    body: dict,
    current_user=Depends(
        require_role("Examiner", "Interviewer", "Admin")
    ),
):
    """Remove multiple candidate assignments using the existing safe removal flow."""
    raw_candidate_ids = (
        body.get("candidate_ids")
        or body.get("candidateids")
        or []
    )
    if not isinstance(raw_candidate_ids, list):
        raise HTTPException(
            status_code=400,
            detail="candidate_ids must be an array",
        )

    candidate_ids = []
    seen = set()
    for value in raw_candidate_ids:
        candidate_id = str(value or "").strip()
        if candidate_id and candidate_id not in seen:
            seen.add(candidate_id)
            candidate_ids.append(candidate_id)

    if not candidate_ids:
        raise HTTPException(
            status_code=400,
            detail="Select at least one assigned candidate to remove.",
        )

    results = await asyncio.gather(
        *[
            unassign_candidate(
                exam_id=exam_id,
                candidate_id=candidate_id,
                current_user=current_user,
            )
            for candidate_id in candidate_ids
        ],
        return_exceptions=True,
    )

    removed = []
    failed = []
    email_failures = []
    for candidate_id, result in zip(candidate_ids, results):
        if isinstance(result, Exception):
            detail = (
                result.detail
                if isinstance(result, HTTPException)
                else str(result)
            )
            failed.append({
                "candidate_id": candidate_id,
                "error": detail,
            })
            continue

        removed.append(candidate_id)
        if not result.get("email_sent", False):
            email_failures.append({
                "candidate_id": candidate_id,
                "error": result.get("email_error")
                or "Removal email was not sent",
            })

    if not removed and failed:
        raise HTTPException(
            status_code=400,
            detail="No selected candidate assignments could be removed.",
        )

    return {
        "message": f"{len(removed)} candidate(s) removed successfully.",
        "removed_candidate_ids": removed,
        "failed": failed,
        "email_failures": email_failures,
    }


@router.post("/{exam_id}/assign-candidates")
async def assign_candidates_bulk(
    exam_id: str,
    body: dict,
    current_user=Depends(
        require_role("Examiner", "Interviewer", "Admin")
    ),
):
    """Assign multiple unique candidates in one request, up to the exam limit."""
    db = get_db()
    exam = await _ensure_exam_access(db, exam_id, current_user)
    current_user_id = (
        current_user.get("user_id")
        or current_user.get("userid")
    )

    raw_candidate_ids = (
        body.get("candidate_ids")
        or body.get("candidateids")
        or body.get("candidate_ids")
        or []
    )
    if not isinstance(raw_candidate_ids, list):
        raise HTTPException(
            status_code=400,
            detail="candidate_ids must be an array",
        )

    candidate_ids = []
    seen = set()
    for value in raw_candidate_ids:
        candidate_id = str(value or "").strip()
        if candidate_id and candidate_id not in seen:
            seen.add(candidate_id)
            candidate_ids.append(candidate_id)

    if not candidate_ids:
        raise HTTPException(
            status_code=400,
            detail="Select at least one candidate to assign.",
        )

    exam_project_id = str(exam.get("project_id") or exam.get("projectid") or "").strip()
    is_global_exam = exam_project_id == ALL_PROJECTS_ID or bool(exam.get("is_global", exam.get("isglobal", False)))
    if exam_project_id and not is_global_exam:
        eligible_rows = await db.project_user_mappings.find({"project_id": exam_project_id, "role": "Candidate", "is_active": True, "user_id": {"$in": candidate_ids}}).to_list(None)
        eligible_ids = {str(row.get("user_id") or "") for row in eligible_rows}
        ineligible_ids = [candidate_id for candidate_id in candidate_ids if candidate_id not in eligible_ids]
        if ineligible_ids:
            raise HTTPException(status_code=400, detail=f"Candidate(s) are not mapped to project {exam.get('project_name') or exam.get('projectname')}: " + ", ".join(ineligible_ids))

    assigned_documents = await db.assessments.find(
        {"$or": [{"exam_id": exam_id}, {"examid": exam_id}]},
        {"_id": 0, "candidate_id": 1, "candidateid": 1},
    ).to_list(None)
    assigned_ids = {
        str(item.get("candidate_id") or item.get("candidateid") or "").strip()
        for item in assigned_documents
    }
    assigned_ids.discard("")

    new_candidate_ids = [
        candidate_id
        for candidate_id in candidate_ids
        if candidate_id not in assigned_ids
    ]
    skipped_ids = [
        candidate_id
        for candidate_id in candidate_ids
        if candidate_id in assigned_ids
    ]

    if len(assigned_ids) + len(new_candidate_ids) > MAX_CANDIDATES_PER_EXAM:
        available_slots = max(0, MAX_CANDIDATES_PER_EXAM - len(assigned_ids))
        raise HTTPException(
            status_code=409,
            detail=(
                f"Only {available_slots} assignment slot(s) remain. "
                f"A maximum of {MAX_CANDIDATES_PER_EXAM} candidates "
                "can be assigned to an exam."
            ),
        )

    users = []
    invalid_ids = []
    for candidate_id in new_candidate_ids:
        user = await db.users.find_one(_get_user_query(candidate_id))
        if not user or user.get("role") != "Candidate":
            invalid_ids.append(candidate_id)
        else:
            users.append((candidate_id, user))

    if invalid_ids:
        raise HTTPException(
            status_code=404,
            detail=(
                "Candidate record not found for: "
                + ", ".join(invalid_ids)
            ),
        )

    if not users:
        return {
            "message": "All selected candidates are already assigned.",
            "assigned": [],
            "skipped_candidate_ids": skipped_ids,
            "email_failures": [],
        }

    now = datetime.utcnow()
    assessment_documents = []
    audit_documents = []
    hydrated_payloads = []

    for candidate_id, user in users:
        assessment_id = await generate_assessment_id()
        assessment_document = {
            "assessment_id": assessment_id,
            "assessmentid": assessment_id,
            "exam_id": exam_id,
            "examid": exam_id,
            "project_id": exam_project_id or None,
            "projectid": exam_project_id or None,
            "project_name": exam.get("project_name") or exam.get("projectname") or "",
            "projectname": exam.get("project_name") or exam.get("projectname") or "",
            "is_global": is_global_exam,
            "isglobal": is_global_exam,
            "candidate_id": candidate_id,
            "candidateid": candidate_id,
            "examiner_id": current_user_id,
            "examinerid": current_user_id,
            "status": "ASSIGNED",
            "assessmentstatus": "ASSIGNED",
            "assessment_status": "ASSIGNED",
            "violation_count": 0,
            "violationcount": 0,
            "warning_count": 0,
            "warningcount": 0,
            "risk_score": 0,
            "riskscore": 0,
            "credibility_score": 100,
            "credibilityscore": 100,
            "integrity_score": 100,
            "integrityscore": 100,
            "attendance_status": None,
            "attendancestatus": None,
            "join_time": None,
            "jointime": None,
            "active_time": None,
            "activetime": None,
            "exit_time": None,
            "exittime": None,
            "threshold_reached": False,
            "thresholdreached": False,
            "re_entry_count": 0,
            "reentrycount": 0,
            "final_status": None,
            "finalstatus": None,
            "isfinalized": False,
            "is_finalized": False,
            "enteredexamsession": None,
            "entered_exam_session": None,
            "created_at": now,
            "createdat": now,
            "updated_at": now,
            "updatedat": now,
        }
        assessment_documents.append(assessment_document)
        audit_documents.append({
            "log_id": f"AUD-{uuid.uuid4().hex[:8].upper()}",
            "user_id": current_user_id,
            "userid": current_user_id,
            "exam_id": exam_id,
            "examid": exam_id,
            "assessment_id": assessment_id,
            "assessmentid": assessment_id,
            "candidate_id": candidate_id,
            "candidateid": candidate_id,
            "action": "AssignCandidate",
            "reason": f"Bulk assigned candidate {user.get('name') or candidate_id}",
            "timestamp": now,
        })
        payload = _merge_exam_assessment(exam or {}, assessment_document)
        payload["candidate_name"] = user.get("name", candidate_id)
        payload["candidate_email"] = user.get("email", "")
        hydrated_payloads.append(payload)

    await db.assessments.insert_many(assessment_documents)
    if audit_documents:
        await db.audit_logs.insert_many(audit_documents)

    await asyncio.gather(*[
        emit_assessment_event("assessment_created", payload)
        for payload in hydrated_payloads
    ])

    async def send_assignment_email(candidate_id, user):
        candidate_email = user.get("email", "")
        if not candidate_email:
            return {
                "candidate_id": candidate_id,
                "error": "Candidate email address is unavailable",
            }
        try:
            await send_exam_assignment_email(
                candidate_email=candidate_email,
                candidate_name=user.get("name", candidate_id),
                exam=exam,
            )
            return None
        except Exception as exc:
            logger.exception(
                "Bulk assignment email failed for candidate %s and exam %s",
                candidate_id,
                exam_id,
            )
            return {"candidate_id": candidate_id, "error": str(exc)}

    email_results = await asyncio.gather(*[
        send_assignment_email(candidate_id, user)
        for candidate_id, user in users
    ])
    email_failures = [item for item in email_results if item]

    return {
        "message": f"{len(hydrated_payloads)} candidate(s) assigned successfully.",
        "assigned": hydrated_payloads,
        "assigned_candidate_ids": [item[0] for item in users],
        "skipped_candidate_ids": skipped_ids,
        "email_failures": email_failures,
    }


@router.post("/{exam_id}/assign")
async def assign_candidate(
    exam_id: str,
    body: dict,
    current_user=Depends(
        require_role("Examiner", "Interviewer", "Admin")
    ),
):
    db = get_db()

    exam = await _ensure_exam_access(
        db,
        exam_id,
        current_user,
    )

    current_user_id = (
        current_user.get("user_id")
        or current_user.get("userid")
    )

    candidate_id = str(
        body.get("candidate_id")
        or body.get("candidateid")
        or ""
    ).strip()

    if not candidate_id:
        raise HTTPException(
            status_code=400,
            detail="candidate_id is required",
        )

    user = await db.users.find_one(
        _get_user_query(candidate_id)
    )

    if (
        not user
        or user.get("role") != "Candidate"
    ):
        raise HTTPException(
            status_code=404,
            detail="Candidate not found",
        )

    existing = (
        await db.assessments.find_one(
            _get_assessment_query(
                exam_id,
                candidate_id,
            )
        )
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Candidate already assigned",
        )

    exam_project_id = str(exam.get("project_id") or exam.get("projectid") or "")
    is_global_exam = exam_project_id == ALL_PROJECTS_ID or bool(exam.get("is_global", exam.get("isglobal", False)))
    if exam_project_id and not is_global_exam and not await db.project_user_mappings.find_one({"project_id": exam_project_id, "user_id": candidate_id, "role": "Candidate", "is_active": True}):
        raise HTTPException(status_code=400, detail=f"Candidate is not mapped to project {exam.get('project_name') or exam.get('projectname')}")

    assigned_documents = await db.assessments.find(
        {
            "$or": [
                {"exam_id": exam_id},
                {"examid": exam_id},
            ]
        },
        {
            "_id": 0,
            "candidate_id": 1,
            "candidateid": 1,
        },
    ).to_list(None)
    assigned_candidate_ids = {
        str(
            item.get("candidate_id")
            or item.get("candidateid")
            or ""
        ).strip()
        for item in assigned_documents
    }
    assigned_candidate_ids.discard("")

    if len(assigned_candidate_ids) >= MAX_CANDIDATES_PER_EXAM:
        raise HTTPException(
            status_code=409,
            detail=(
                f"A maximum of {MAX_CANDIDATES_PER_EXAM} "
                "candidates can be assigned to an exam."
            ),
        )

    assessment_id = (
        await generate_assessment_id()
    )

    now = datetime.utcnow()

    assessment_document = {
        "assessment_id": assessment_id,
        "assessmentid": assessment_id,
        "exam_id": exam_id,
        "examid": exam_id,
        "project_id": exam_project_id or None,
        "projectid": exam_project_id or None,
        "project_name": exam.get("project_name") or exam.get("projectname"),
        "projectname": exam.get("project_name") or exam.get("projectname"),
        "is_global": is_global_exam,
        "isglobal": is_global_exam,
        "candidate_id": candidate_id,
        "candidateid": candidate_id,
        "examiner_id": current_user_id,
        "examinerid": current_user_id,
        "status": "ASSIGNED",
        "assessmentstatus": "ASSIGNED",
        "assessment_status": "ASSIGNED",
        "violation_count": 0,
        "violationcount": 0,
        "warning_count": 0,
        "warningcount": 0,
        "risk_score": 0,
        "riskscore": 0,
        "credibility_score": 100,
        "credibilityscore": 100,
        "integrity_score": 100,
        "integrityscore": 100,
        "attendance_status": None,
        "attendancestatus": None,
        "join_time": None,
        "jointime": None,
        "active_time": None,
        "activetime": None,
        "exit_time": None,
        "exittime": None,
        "threshold_reached": False,
        "thresholdreached": False,
        "re_entry_count": 0,
        "reentrycount": 0,
        "final_status": None,
        "finalstatus": None,
        "isfinalized": False,
        "is_finalized": False,
        "enteredexamsession": None,
        "entered_exam_session": None,
        "created_at": now,
        "createdat": now,
        "updated_at": now,
        "updatedat": now,
    }

    await db.assessments.insert_one(
        assessment_document
    )

    await db.audit_logs.insert_one(
        {
            "log_id": (
                f"AUD-{uuid.uuid4().hex[:8].upper()}"
            ),
            "user_id": current_user_id,
            "userid": current_user_id,
            "exam_id": exam_id,
            "examid": exam_id,
            "assessment_id": assessment_id,
            "assessmentid": assessment_id,
            "candidate_id": candidate_id,
            "candidateid": candidate_id,
            "action": "AssignCandidate",
            "reason": (
                f"Assigned candidate {user.get('name') or candidate_id}"
            ),
            "timestamp": now,
        }
    )

    assessment_payload = _merge_exam_assessment(
        exam or {},
        assessment_document,
    )
    assessment_payload["candidate_name"] = user.get("name", candidate_id)
    assessment_payload["candidate_email"] = user.get("email", "")

    email_sent = False
    email_error = None
    candidate_email = user.get("email", "")
    if candidate_email:
        try:
            await send_exam_assignment_email(
                candidate_email=candidate_email,
                candidate_name=user.get("name", candidate_id),
                exam=exam,
            )
            email_sent = True
        except Exception as exc:
            email_error = str(exc)
            logger.exception("Assignment email failed for candidate %s and exam %s", candidate_id, exam_id)
    else:
        email_error = "Candidate email address is unavailable"
        logger.warning("No email available for assigned candidate %s", candidate_id)

    await emit_assessment_event("assessment_created", assessment_payload)
    return {
        "message": "Candidate assigned",
        "email_sent": email_sent,
        "email_error": email_error,
        "assessment": assessment_payload,
        **assessment_payload,
    }
