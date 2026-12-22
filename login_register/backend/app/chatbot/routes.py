from __future__ import annotations

import json
import os
from typing import Literal
from urllib.request import Request as UrlRequest, urlopen

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["user", "model"]
    content: str = Field(min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=8)


def create_chatbot_router(get_context, _overview) -> APIRouter:
    router = APIRouter()

    @router.post("/assistant/chat")
    def assistant_chat(payload: ChatRequest, context: dict = Depends(get_context)) -> dict:
        key = os.getenv("GEMINI_API_KEY", "").strip()
        if not key:
            raise HTTPException(status_code=503, detail="Assistant is not configured")
        if payload.messages[-1].role != "user":
            raise HTTPException(status_code=400, detail="Last message must be from the user")
        account = {
            "account_type": context["account_type"],
            "role": context["role"],
            "metrics": _overview(context)["metrics"],
        }
        system = (
            "You are CollectFlow Assistant. Answer briefly, in the user's language. "
            "Use only the account data below. If something is not there, say you don't know. "
            "You are read-only: you cannot make payments or change records.\n"
            "Account data: " + json.dumps(account, default=str)
        )
        model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": m.role, "parts": [{"text": m.content}]} for m in payload.messages],
        }
        request = UrlRequest(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            data=json.dumps(body).encode(),
            headers={"Content-Type": "application/json", "x-goog-api-key": key},
            method="POST",
        )
        try:
            with urlopen(request, timeout=30) as response:
                parts = json.load(response)["candidates"][0]["content"]["parts"]
            reply = "".join(p.get("text", "") for p in parts if not p.get("thought"))
        except (OSError, KeyError, IndexError, ValueError) as exc:
            print("Gemini error:", exc)
            raise HTTPException(status_code=502, detail="Assistant could not reply. Try again.")
        if not reply:
            raise HTTPException(status_code=502, detail="Assistant returned an empty reply. Try again.")
        return {"reply": reply}

    return router
