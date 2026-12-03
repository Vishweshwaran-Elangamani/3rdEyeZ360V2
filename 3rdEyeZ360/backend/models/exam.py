# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : exam.py
# Module    : 3rdEyeZ360 Data Model Layer
# Purpose   : Defines database entities, schemas, and persistence structures
#             used by the 3rdEyeZ360 backend.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. ExamModel - Defines the exam model component
# --------------------------------------------------------------------
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class ExamModel(BaseModel):
    exam_id: str
    name: str
    description: Optional[str] = ""
    examiner_id: str
    date: str
    start_time: str
    end_time: str
    duration_minutes: int
    violation_threshold: int = 10
    allowed_websites: List[str] = []
    instructions: Optional[str] = ""
    status: str = "Draft"
    created_at: datetime = None 