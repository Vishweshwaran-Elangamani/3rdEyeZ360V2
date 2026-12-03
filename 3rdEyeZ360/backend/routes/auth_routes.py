# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : auth_routes.py
# Module    : 3rdEyeZ360 Routing Layer
# Purpose   : Defines API routes and maps incoming requests to the appropriate
#             controllers, dependencies, and authorization checks.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. LoginRequest - Defines the login request component
# 2. RefreshRequest - Defines the refresh request component
# 3. LogoutRequest - Defines the logout request component
# 4. login_route() - Processes login route
# 5. refresh_route() - Processes refresh route
# 6. logout_route() - Processes logout route
# --------------------------------------------------------------------
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr

from controllers.auth_controller import login, logout, refresh_token

router = APIRouter(prefix="/api/auth", tags=["Auth"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class LogoutRequest(BaseModel):
    refresh_token: str


@router.post("/login")
async def login_route(req: LoginRequest):
    try:
        return await login(req.email, req.password)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=str(e))


@router.post("/refresh")
async def refresh_route(req: RefreshRequest):
    try:
        return await refresh_token(req.refresh_token)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=str(e))


@router.post("/logout")
async def logout_route(req: LogoutRequest):
    try:
        return await logout(req.refresh_token)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))