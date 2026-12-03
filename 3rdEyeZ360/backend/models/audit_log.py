# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : audit_log.py
# Module    : 3rdEyeZ360 Data Model Layer
# Purpose   : Defines database entities, schemas, and persistence structures
#             used by the 3rdEyeZ360 backend.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. AuditLogModel - Defines the audit log model component
# --------------------------------------------------------------------
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class AuditLogModel(BaseModel):
    log_id: str
    exam_id: Optional[str] = None
    assessment_id: Optional[str] = None
    user_id: str
    action: str
    reason: Optional[str] = None
    detail: Optional[str] = None
    timestamp: datetime = None