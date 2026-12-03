# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : user.py
# Module    : 3rdEyeZ360 Data Model Layer
# Purpose   : Defines database entities, schemas, and persistence structures
#             used by the 3rdEyeZ360 backend.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. UserModel - Defines the user model component
# --------------------------------------------------------------------
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr


class UserModel(BaseModel):
    user_id: str
    keycloak_id: str
    name: str
    first_name: str
    last_name: str
    email: EmailStr
    role: str
    status: str = "Active"
    created_at: datetime = None
    last_login: Optional[datetime] = None

    class Config:
        arbitrary_types_allowed = True