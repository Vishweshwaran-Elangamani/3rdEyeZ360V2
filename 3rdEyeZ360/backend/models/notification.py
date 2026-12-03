# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : notification.py
# Module    : 3rdEyeZ360 Data Model Layer
# Purpose   : Defines database entities, schemas, and persistence structures
#             used by the 3rdEyeZ360 backend.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. NotificationModel - Defines the notification model component
# --------------------------------------------------------------------
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class NotificationModel(BaseModel):
    notification_id: str
    user_id: str
    title: str
    message: str
    type: str = "Info"
    read: bool = False
    created_at: datetime = None