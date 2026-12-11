# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : id_generator.py
# Module    : 3rdEyeZ360 Utility Layer
# Purpose   : Provides reusable constants and helper functions used across the
#             3rdEyeZ360 backend.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. generate_user_id() - Generates user id
# 2. generate_exam_id() - Generates exam id
# 3. generate_assessment_id() - Generates assessment id
# 4. generateuserid() - Processes generateuserid
# 5. generateexamid() - Processes generateexamid
# 6. generateassessmentid() - Processes generateassessmentid
# --------------------------------------------------------------------
from config.database import get_db
import uuid


async def _generate_unique_id(collection_name: str, field_name: str, prefix: str) -> str:
    db = get_db()

    for _ in range(20):
        candidate_id = f"{prefix}-{uuid.uuid4().hex[:8].upper()}"
        exists = await db[collection_name].find_one({field_name: candidate_id})
        if not exists:
            return candidate_id

    raise RuntimeError(f"Failed to generate unique ID for {collection_name}.{field_name}")


async def generate_user_id(role: str) -> str:
    prefix_map = {
        "Admin": "ADMN",
        "Examiner": "EXAM",
        "Candidate": "CAND",
    }
    prefix = prefix_map.get(role, "USER")
    return await _generate_unique_id("users", "user_id", prefix)


async def generate_exam_id() -> str:
    return await _generate_unique_id("exams", "exam_id", "EXM")


async def generate_assessment_id() -> str:
    return await _generate_unique_id("assessments", "assessment_id", "ASM")


async def generateuserid(role: str) -> str:
    return await generate_user_id(role)


async def generateexamid() -> str:
    return await generate_exam_id()


async def generateassessmentid() -> str:
    return await generate_assessment_id()

async def generate_custom_id(collection_name: str, field_name: str, prefix: str, width: int = 6) -> str:
    db = get_db()
    pipeline = [{"$match": {field_name: {"$regex": f"^{prefix}-[0-9]+$"}}}, {"$project": {"n": {"$toInt": {"$arrayElemAt": [{"$split": [f"${field_name}", "-"]}, 1]}}}}, {"$sort": {"n": -1}}, {"$limit": 1}]
    rows = await db[collection_name].aggregate(pipeline).to_list(1)
    number = (rows[0]["n"] if rows else 0) + 1
    return f"{prefix}-{number:0{width}d}"
