# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : warning.py
# Module    : 3rdEyeZ360 Data Model Layer
# Purpose   : Defines database entities, schemas, and persistence structures
#             used by the 3rdEyeZ360 backend.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. WarningModel - Defines the warning model component
# --------------------------------------------------------------------
from pydantic import BaseModel
from datetime import datetime

class WarningModel(BaseModel):
    warning_id: str
    assessment_id: str
    candidate_id: str
    exam_id: str
    type: str
    detail: str
    count: int = 1
    timestamp: datetime = None