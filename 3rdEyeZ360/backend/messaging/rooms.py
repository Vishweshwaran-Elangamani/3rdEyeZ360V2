# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : rooms.py
# Module    : 3rdEyeZ360 Messaging Layer
# Purpose   : Provides real-time messaging, authorization, history, repository,
#             room, producer, consumer, and socket-handling operations.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. general_room() - Processes general room
# 2. private_room() - Processes private room
# 3. general_conversation_id() - Processes general conversation id
# 4. private_conversation_id() - Processes private conversation id
# 5. room_for() - Processes room for
# 6. conversation_id_for() - Processes conversation id for
# --------------------------------------------------------------------
from .constants import GENERAL, PRIVATE


def general_room(exam_id: str) -> str:
    return f"chat:exam:{exam_id}:general"


def private_room(exam_id: str, candidate_id: str) -> str:
    return f"chat:exam:{exam_id}:candidate:{candidate_id}"


def general_conversation_id(exam_id: str) -> str:
    return f"{exam_id}:GENERAL"


def private_conversation_id(exam_id: str, candidate_id: str) -> str:
    return f"{exam_id}:PRIVATE:{candidate_id}"


def room_for(conversation_type: str, exam_id: str, candidate_id: str | None = None) -> str:
    conversation_type = str(conversation_type or "").upper()
    if conversation_type == GENERAL:
        return general_room(exam_id)
    if conversation_type == PRIVATE and candidate_id:
        return private_room(exam_id, candidate_id)
    raise ValueError("A private conversation requires candidateid")


def conversation_id_for(conversation_type: str, exam_id: str, candidate_id: str | None = None) -> str:
    conversation_type = str(conversation_type or "").upper()
    if conversation_type == GENERAL:
        return general_conversation_id(exam_id)
    if conversation_type == PRIVATE and candidate_id:
        return private_conversation_id(exam_id, candidate_id)
    raise ValueError("A private conversation requires candidateid")
