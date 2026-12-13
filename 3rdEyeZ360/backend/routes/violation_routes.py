# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : violation_routes.py
# Module    : 3rdEyeZ360 Routing Layer
# Purpose   : Defines API routes and maps incoming requests to the appropriate
#             controllers, dependencies, and authorization checks.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. get_candidate_violation_summary() - Retrieves candidate violation summary
# 2. get_violations_by_assessment() - Retrieves violations by assessment
# 3. get_shared_report_violation_evidence() - Retrieves shared report violation evidence
# 4. get_violation_evidence() - Retrieves violation evidence
# 5. review_violation() - Processes review violation
# 6. get_monitoring_events() - Retrieves monitoring events
# 7. get_violations() - Retrieves violations
# --------------------------------------------------------------------
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool

from config.database import get_db
from middleware.auth import require_role
from services.evidence_service import get_evidence_base64
from services.assessment_service import log_audit
from services.violation_service import dismiss_violation
from sockets.monitoring_socket import emit_assessment_event, emit_violation_event

router = APIRouter(prefix="/api/violations", tags=["Violations"])


def _serialize(document: dict | None) -> dict:
    return {
        key: str(value) if key == "_id" else value
        for key, value in (document or {}).items()
        if key != "_id"
    }


def _user_id(current_user: dict):
    return current_user.get("user_id") or current_user.get("userid")


def _role(current_user: dict) -> str:
    return str(current_user.get("role") or "").strip()


def _exam_query(exam_id: str) -> dict:
    return {
        "$or": [
            {"exam_id": exam_id},
            {"examid": exam_id},
        ]
    }


def _candidate_exam_query(exam_id: str, candidate_id: str) -> dict:
    return {
        "$and": [
            _exam_query(exam_id),
            {
                "$or": [
                    {"candidate_id": candidate_id},
                    {"candidateid": candidate_id},
                ]
            },
        ]
    }


def _assessment_query(assessment_id: str) -> dict:
    return {
        "$or": [
            {"assessment_id": assessment_id},
            {"assessmentid": assessment_id},
        ]
    }


def _violation_query(violation_id: str) -> dict:
    return {
        "$or": [
            {"violation_id": violation_id},
            {"violationid": violation_id},
        ]
    }


def _created_sort():
    return [
        ("createdat", -1),
        ("created_at", -1),
        ("timestamp", -1),
    ]


def _assessment_value(assessment: dict, *keys, default=None):
    for key in keys:
        value = assessment.get(key)
        if value is not None:
            return value
    return default


async def _find_exam(db, exam_id: str):
    return await db.exams.find_one(_exam_query(exam_id))


async def _find_assessment(db, assessment_id: str):
    return await db.assessments.find_one(_assessment_query(assessment_id))


async def _ensure_exam_access(db, exam_id: str, current_user: dict):
    exam = await _find_exam(db, exam_id)
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")

    if _role(current_user) == "Examiner":
        examiner_id = exam.get("examiner_id") or exam.get("examinerid")
        if str(examiner_id) != str(_user_id(current_user)):
            raise HTTPException(status_code=403, detail="Access denied")

    return exam


async def _ensure_assessment_access(
    db,
    assessment: dict,
    current_user: dict,
):
    role = _role(current_user)
    current_user_id = _user_id(current_user)
    candidate_id = assessment.get("candidate_id") or assessment.get("candidateid")
    examiner_id = assessment.get("examiner_id") or assessment.get("examinerid")

    if role == "Candidate" and str(candidate_id) != str(current_user_id):
        raise HTTPException(status_code=403, detail="Access denied")

    if role == "Examiner" and str(examiner_id) != str(current_user_id):
        exam_id = assessment.get("exam_id") or assessment.get("examid")
        exam = await _find_exam(db, exam_id)
        exam_examiner_id = (exam or {}).get("examiner_id") or (exam or {}).get(
            "examinerid"
        )
        if str(exam_examiner_id) != str(current_user_id):
            raise HTTPException(status_code=403, detail="Access denied")


async def _ensure_candidate_exam_access(
    db,
    exam_id: str,
    candidate_id: str,
    current_user: dict,
):
    if _role(current_user) == "Candidate":
        if str(_user_id(current_user)) != str(candidate_id):
            raise HTTPException(status_code=403, detail="Access denied")

        assessment = await db.assessments.find_one(
            _candidate_exam_query(exam_id, candidate_id)
        )
        if not assessment:
            raise HTTPException(status_code=404, detail="Assessment not found")

        return assessment

    await _ensure_exam_access(db, exam_id, current_user)
    return await db.assessments.find_one(
        _candidate_exam_query(exam_id, candidate_id)
    )


def _normalize_warning(document: dict) -> dict:
    data = _serialize(document)
    warning_id = data.get("warningid") or data.get("warning_id")
    created_at = data.get("createdat") or data.get("created_at") or data.get(
        "timestamp"
    )

    data.update(
        {
            "warningid": warning_id,
            "warning_id": warning_id,
            "eventtype": "WARNING",
            "event_type": "WARNING",
            "timestamp": created_at,
            "createdat": created_at,
            "created_at": created_at,
            "evidenceavailable": False,
            "evidence_available": False,
        }
    )
    return data


def _normalize_violation(document: dict) -> dict:
    data = _serialize(document)
    violation_id = data.get("violationid") or data.get("violation_id")
    created_at = data.get("createdat") or data.get("created_at") or data.get(
        "timestamp"
    )
    evidence_object = (
        data.get("evidenceobject")
        or data.get("evidence_object")
        or data.get("screenshotpath")
        or data.get("screenshot_path")
    )
    evidence_available = bool(
        data.get("evidenceavailable")
        or data.get("evidence_available")
        or evidence_object
    )

    data.update(
        {
            "violationid": violation_id,
            "violation_id": violation_id,
            "eventtype": "VIOLATION",
            "event_type": "VIOLATION",
            "timestamp": created_at,
            "createdat": created_at,
            "created_at": created_at,
            "evidenceavailable": evidence_available,
            "evidence_available": evidence_available,
            "evidenceobject": evidence_object,
            "evidence_object": evidence_object,
        }
    )
    return data


@router.get("/assessment/{assessment_id}/candidate-summary")
async def get_candidate_violation_summary(
    assessment_id: str,
    current_user=Depends(require_role("Candidate", "TemporaryCandidate")),
):
    db = get_db()
    assessment = await _find_assessment(db, assessment_id)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")
    await _ensure_assessment_access(db, assessment, current_user)

    violations = (
        await db.violations.find({"$and": [_assessment_query(assessment_id), {"status": {"$ne": "DISMISSED"}}]})
        .sort(_created_sort())
        .to_list(None)
    )
    violation_count = int(
        _assessment_value(
            assessment,
            "violationcount",
            "violation_count",
            default=len(violations),
        )
        or 0
    )
    allowed_limit = int(
        _assessment_value(
            assessment,
            "violationthreshold",
            "violation_threshold",
            "threshold",
            default=0,
        )
        or 0
    )

    candidate_events = []
    for item in violations:
        normalized = _normalize_violation(item)
        violation_type = (
            normalized.get("violationtype")
            or normalized.get("violation_type")
            or normalized.get("type")
            or normalized.get("detail")
            or "Violation"
        )
        message = (
            normalized.get("message")
            or normalized.get("warningmessage")
            or normalized.get("warning_message")
            or normalized.get("detail")
            or "A proctoring violation was detected."
        )
        candidate_events.append({
            "violationid": normalized.get("violationid"),
            "violation_id": normalized.get("violation_id"),
            "violationtype": violation_type,
            "violation_type": violation_type,
            "message": message,
            "warningmessage": message,
            "warning_message": message,
            "timestamp": normalized.get("timestamp"),
        })

    return {
        "assessmentid": assessment_id,
        "assessment_id": assessment_id,
        "violations": candidate_events,
        "violationcount": violation_count,
        "violation_count": violation_count,
        "allowedlimit": allowed_limit,
        "allowed_limit": allowed_limit,
        "warninglevel": "FINAL" if violation_count == max(1, allowed_limit - 1) else "HIGH" if violation_count >= max(1, allowed_limit - 2) else "STANDARD",
        "warning_level": "FINAL" if violation_count == max(1, allowed_limit - 1) else "HIGH" if violation_count >= max(1, allowed_limit - 2) else "STANDARD",
        "graceuntil": assessment.get("violation_grace_until"),
        "grace_until": assessment.get("violation_grace_until"),
        "thresholdreached": bool(assessment.get("threshold_reached")),
        "threshold_reached": bool(assessment.get("threshold_reached")),
    }


@router.get("/assessment/{assessment_id}")
async def get_violations_by_assessment(
    assessment_id: str,
    current_user=Depends(require_role("Examiner", "Interviewer", "Admin", "Candidate", "TemporaryCandidate")),
):
    db = get_db()
    assessment = await _find_assessment(db, assessment_id)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")

    await _ensure_assessment_access(db, assessment, current_user)

    violations = (
        await db.violations.find(_assessment_query(assessment_id))
        .sort(_created_sort())
        .to_list(None)
    )

    return [_normalize_violation(item) for item in violations]


@router.get("/shared-report/{share_id}/violations/{violation_id}/evidence")
async def get_shared_report_violation_evidence(
    share_id: str,
    violation_id: str,
    current_user=Depends(require_role("Candidate", "TemporaryCandidate")),
):
    db = get_db()
    candidate_id = _user_id(current_user)
    report = await db.shared_assessment_reports.find_one({"$and": [
        {"$or": [{"share_id": share_id}, {"shareid": share_id}]},
        {"$or": [{"candidate_id": candidate_id}, {"candidateid": candidate_id}]},
        {"status": "SHARED"},
    ]})
    if not report:
        raise HTTPException(status_code=404, detail="Shared report not found")

    snapshot = report.get("snapshot") or {}
    shared_violation = next((item for item in snapshot.get("violations", []) if str(
        item.get("violation_id") or item.get("violationid") or ""
    ) == str(violation_id)), None)
    if not shared_violation or not bool(shared_violation.get("evidence_available") or shared_violation.get("evidenceavailable")):
        raise HTTPException(status_code=404, detail="Image proof was not included in this shared report")

    violation = await db.violations.find_one(_violation_query(violation_id))
    if not violation:
        raise HTTPException(status_code=404, detail="Violation not found")
    report_assessment_id = report.get("assessment_id") or report.get("assessmentid")
    violation_assessment_id = violation.get("assessment_id") or violation.get("assessmentid")
    violation_candidate_id = violation.get("candidate_id") or violation.get("candidateid")
    if str(report_assessment_id) != str(violation_assessment_id) or str(candidate_id) != str(violation_candidate_id):
        raise HTTPException(status_code=403, detail="Access denied")

    evidence_object = (
        violation.get("evidenceobject") or violation.get("evidence_object")
        or violation.get("screenshotpath") or violation.get("screenshot_path")
    )
    if not evidence_object:
        raise HTTPException(status_code=404, detail="Image proof is not available")
    try:
        evidence_content = await run_in_threadpool(get_evidence_base64, evidence_object)
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=500, detail="Image proof could not be loaded") from error

    data_url = evidence_content.get("dataurl") or evidence_content.get("data_url")
    if not data_url:
        raise HTTPException(status_code=500, detail="Image proof data is empty")
    await log_audit(
        candidate_id, "ViewSharedAssessmentReportEvidence",
        "Candidate viewed image proof from a shared assessment report",
        report.get("exam_id") or report.get("examid"), report_assessment_id,
        f"share_id={share_id}; violation_id={violation_id}", candidate_id,
        {"share_id": share_id, "violation_id": violation_id},
    )
    return {
        "share_id": share_id,
        "violation_id": violation_id,
        "type": shared_violation.get("type") or "Violation",
        "timestamp": shared_violation.get("timestamp"),
        "content_type": evidence_content.get("contenttype") or evidence_content.get("content_type") or "image/jpeg",
        "data_url": data_url,
    }

@router.get("/{violation_id}/evidence")
async def get_violation_evidence(
    violation_id: str,
    current_user=Depends(require_role("Examiner", "Interviewer", "Admin")),
):
    db = get_db()
    violation = await db.violations.find_one(_violation_query(violation_id))
    if not violation:
        raise HTTPException(status_code=404, detail="Violation not found")

    exam_id = violation.get("exam_id") or violation.get("examid")
    if not exam_id:
        raise HTTPException(
            status_code=400,
            detail="Violation does not contain an exam ID",
        )

    await _ensure_exam_access(db, exam_id, current_user)

    evidence_object = (
        violation.get("evidenceobject")
        or violation.get("evidence_object")
        or violation.get("screenshotpath")
        or violation.get("screenshot_path")
    )
    if not evidence_object:
        raise HTTPException(
            status_code=404,
            detail="Evidence is not available for this violation",
        )

    try:
        evidence_content = await run_in_threadpool(
            get_evidence_base64,
            evidence_object,
        )
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        print("[Violation Evidence] Evidence loading failed:", error)
        raise HTTPException(
            status_code=500,
            detail="Evidence image could not be loaded",
        ) from error

    data = _normalize_violation(violation)
    content_type = (
        evidence_content.get("contenttype")
        or evidence_content.get("content_type")
        or data.get("evidencemimetype")
        or data.get("evidence_mime_type")
        or "image/jpeg"
    )
    data_url = evidence_content.get("dataurl") or evidence_content.get("data_url")
    image_base64 = evidence_content.get("imagebase64") or evidence_content.get(
        "image_base64"
    )

    if not data_url:
        raise HTTPException(
            status_code=500,
            detail="Evidence image data is empty",
        )

    return {
        "violationid": data.get("violationid"),
        "violation_id": data.get("violation_id"),
        "examid": data.get("examid") or data.get("exam_id"),
        "exam_id": data.get("exam_id") or data.get("examid"),
        "candidateid": data.get("candidateid") or data.get("candidate_id"),
        "candidate_id": data.get("candidate_id") or data.get("candidateid"),
        "assessmentid": data.get("assessmentid") or data.get("assessment_id"),
        "assessment_id": data.get("assessment_id") or data.get("assessmentid"),
        "detail": data.get("detail"),
        "message": data.get("message"),
        "confidence": data.get("confidence", 0.0),
        "timestamp": data.get("timestamp"),
        "evidenceavailable": True,
        "evidence_available": True,
        "evidencestatus": "available",
        "evidence_status": "available",
        "evidencemimetype": content_type,
        "evidence_mime_type": content_type,
        "evidenceobject": evidence_object,
        "evidence_object": evidence_object,
        "imagebase64": image_base64,
        "image_base64": image_base64,
        "dataurl": data_url,
        "data_url": data_url,
        "imageurl": data_url,
        "image_url": data_url,
        "size": evidence_content.get("size", 0),
    }


@router.patch("/{violation_id}/review")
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
    existing_assessment = await _find_assessment(db, assessment_id) or {}
    exam = await _find_exam(db, exam_id) or {}
    warning_count = int(
        _assessment_value(existing_assessment, "warningcount", "warning_count", default=0) or 0
    )
    credibility_score = max(0, min(100, 100 - warning_count * 1 - active_count * 10))
    violation_threshold = int(
        _assessment_value(
            existing_assessment,
            "violationthreshold",
            "violation_threshold",
            "threshold",
            default=_assessment_value(
                exam,
                "violationthreshold",
                "violation_threshold",
                "threshold",
                default=10,
            ),
        )
        or 10
    )

    assessment_set = {
        "violationcount": active_count,
        "violation_count": active_count,
        "credibilityscore": credibility_score,
        "credibility_score": credibility_score,
        "updatedat": now,
        "updated_at": now,
    }

    current_status = str(
        _assessment_value(
            existing_assessment,
            "assessmentstatus",
            "assessment_status",
            "status",
            default="",
        )
    ).strip().upper()
    final_status = str(
        _assessment_value(existing_assessment, "finalstatus", "final_status", default="")
    ).strip().upper()
    finalized_reason = str(
        _assessment_value(existing_assessment, "finalizedreason", "finalized_reason", default="")
    ).strip().upper()
    was_threshold_locked = (
        current_status == "LOCKED"
        or final_status == "LOCKED"
        or bool(existing_assessment.get("thresholdreached") or existing_assessment.get("threshold_reached"))
        or finalized_reason in {"VIOLATION_THRESHOLD", "VIOLATIONTHRESHOLD", "THRESHOLD_REACHED", "THRESHOLDREACHED"}
    )

    unlocked_from_disqualification = False
    if requested_status == "REJECTED" and active_count < violation_threshold:
        assessment_set.update(
            {
                "thresholdreached": False,
                "threshold_reached": False,
                "thresholdreachedat": None,
                "threshold_reached_at": None,
                "thresholdviolationcount": None,
                "threshold_violation_count": None,
            }
        )
        if was_threshold_locked and current_status not in {"COMPLETED", "TERMINATED"}:
            unlocked_from_disqualification = True
            has_pending_request = await db.requests.find_one(
                {
                    "$and": [
                        _assessment_query(assessment_id),
                        {"status": "PENDING"},
                    ]
                }
            )
            next_reentry_status = (
                "REENTRY_REQUESTED"
                if (has_pending_request or current_status in {"REENTRY_REQUESTED", "REENTRYREQUESTED"})
                else "REENTRY_REQUIRED"
            )
            assessment_set.update(
                {
                    "status": next_reentry_status,
                    "assessmentstatus": next_reentry_status,
                    "assessment_status": next_reentry_status,
                    "requiresreentryapproval": True,
                    "requires_reentry_approval": True,
                    "reentryapprovalconsumed": False,
                    "reentry_approval_consumed": False,
                    "finalstatus": "",
                    "final_status": "",
                    "isfinalized": False,
                    "is_finalized": False,
                    "finalizedreason": None,
                    "finalized_reason": None,
                    "finalizedat": None,
                    "finalized_at": None,
                }
            )

    await db.assessments.update_one(
        _assessment_query(assessment_id),
        {"$set": assessment_set},
    )

    updated = await db.violations.find_one({"_id": violation["_id"]})
    assessment = await _find_assessment(db, assessment_id)
    serialized_assessment = _serialize(assessment)
    normalized = _normalize_violation(updated)
    await emit_violation_event("violation_reviewed", normalized, assessment)
    if requested_status == "REJECTED":
        await emit_violation_event(
            "violation_dismissed",
            normalized,
            {
                **serialized_assessment,
                "assessment": serialized_assessment,
                "violationcount": active_count,
                "violation_count": active_count,
            },
        )
    await emit_assessment_event("assessment_updated", serialized_assessment)
    return {
        "message": f"Violation evidence {requested_status.lower()}",
        "violation": normalized,
        "assessment": serialized_assessment,
        "violationcount": active_count,
        "violation_count": active_count,
        "unlocked": unlocked_from_disqualification,
    }
@router.get("/{exam_id}/{candidate_id}/events")
async def get_monitoring_events(
    exam_id: str,
    candidate_id: str,
    current_user=Depends(require_role("Examiner", "Interviewer", "Admin", "Candidate", "TemporaryCandidate")),
):
    db = get_db()
    assessment = await _ensure_candidate_exam_access(
        db,
        exam_id,
        candidate_id,
        current_user,
    )

    query = _candidate_exam_query(exam_id, candidate_id)
    warnings = await db.warnings.find(query).sort(_created_sort()).to_list(None)
    violations = await db.violations.find(query).sort(_created_sort()).to_list(None)

    warning_count = int(
        _assessment_value(
            assessment or {},
            "warningcount",
            "warning_count",
            default=len(warnings),
        )
        or 0
    )
    violation_count = int(
        _assessment_value(
            assessment or {},
            "violationcount",
            "violation_count",
            default=len(violations),
        )
        or 0
    )
    credibility_score = int(
        _assessment_value(
            assessment or {},
            "credibilityscore",
            "credibility_score",
            default=100,
        )
        or 0
    )

    return {
        "examid": exam_id,
        "exam_id": exam_id,
        "candidateid": candidate_id,
        "candidate_id": candidate_id,
        "assessmentid": (assessment or {}).get("assessmentid")
        or (assessment or {}).get("assessment_id"),
        "assessment_id": (assessment or {}).get("assessment_id")
        or (assessment or {}).get("assessmentid"),
        "warnings": [_normalize_warning(item) for item in warnings],
        "violations": [_normalize_violation(item) for item in violations],
        "warningcount": warning_count,
        "warning_count": warning_count,
        "violationcount": violation_count,
        "violation_count": violation_count,
        "credibilityscore": credibility_score,
        "credibility_score": credibility_score,
    }


@router.get("/{exam_id}/{candidate_id}")
async def get_violations(
    exam_id: str,
    candidate_id: str,
    current_user=Depends(require_role("Examiner", "Interviewer", "Admin", "Candidate", "TemporaryCandidate")),
):
    db = get_db()
    await _ensure_candidate_exam_access(
        db,
        exam_id,
        candidate_id,
        current_user,
    )

    violations = (
        await db.violations.find(_candidate_exam_query(exam_id, candidate_id))
        .sort(_created_sort())
        .to_list(None)
    )

    return [_normalize_violation(item) for item in violations]
