from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field, HttpUrl

SessionType = Literal["SINGLE_SESSION", "MULTI_SESSION"]

class SessionInput(BaseModel):
    start_at: datetime
    end_at: datetime
    capacity: int = Field(default=1, ge=1, le=100)

class InterviewCreate(BaseModel):
    name: str = Field(min_length=3, max_length=150)
    description: str = Field(default="", max_length=2000)
    site_link: HttpUrl | None = None
    session_type: SessionType
    duration_minutes: int = Field(ge=5, le=480)
    sessions: list[SessionInput] = Field(min_length=1)
    instructions: str = Field(default="", max_length=4000)

class CandidateAssignmentRequest(BaseModel):
    candidate_ids: list[str] = Field(min_length=1)

class ProfilePictureValidation(BaseModel):
    image_url: str
    valid: bool
    face_count: int = 0
    issues: list[str] = []
    suggestions: list[str] = []

class SessionSelection(BaseModel):
    session_id: str

class InterviewStatusUpdate(BaseModel):
    status: Literal["WAITING", "STARTED", "IN_PROGRESS", "PAUSED", "COMPLETED", "CANCELLED"]
