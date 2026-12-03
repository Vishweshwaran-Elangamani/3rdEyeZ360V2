# Copyright (c) 2026 Relevantz Technology Services, Inc.
# All Rights Reserved Worldwide.
#
# File      : lifecycle.py
# Module    : 3rdEyeZ360 Messaging Layer
# Purpose   : Provides real-time messaging, authorization, history, repository,
#             room, producer, consumer, and socket-handling operations.
#
# --------------------------------------------------------------------
# Table of Contents
# --------------------------------------------------------------------
# 1. start_messaging() - Starts messaging
# 2. stop_messaging() - Stops messaging
# --------------------------------------------------------------------
from .consumer import chat_consumer
from .producer import chat_producer
from .repository import ChatRepository


async def start_messaging(db, sio) -> None:
    repository = ChatRepository(db)
    await repository.ensure_indexes()

    try:
        await chat_producer.start()
        await chat_consumer.start(db, sio)
    except Exception:
        await chat_consumer.stop()
        await chat_producer.stop()
        raise

    print("[Messaging] Messaging services ready")


async def stop_messaging() -> None:
    await chat_consumer.stop()
    await chat_producer.stop()
    print("[Messaging] Messaging services stopped")
