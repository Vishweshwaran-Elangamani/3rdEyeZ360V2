# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : __init__.py
# Module    : 3rdEyeZ360 Messaging Layer
# Purpose   : Provides real-time messaging, authorization, history, repository,
#             room, producer, consumer, and socket-handling operations.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# No public operations - Defines package or module-level behavior
# --------------------------------------------------------------------
"""Kafka-backed assessment messaging package."""

from .lifecycle import start_messaging, stop_messaging

__all__ = ["start_messaging", "stop_messaging"]
