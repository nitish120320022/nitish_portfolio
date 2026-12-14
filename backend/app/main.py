"""FastAPI backend for the portfolio's public AI assistant."""

from __future__ import annotations

import logging
import os
import time
from collections import defaultdict, deque
from typing import Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .prompts import PORTFOLIO_ASSISTANT_INSTRUCTIONS

load_dotenv()
logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("portfolio-chatbot")

NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY", "").strip()

NVIDIA_MODEL = os.getenv(
    "NVIDIA_MODEL",
    "nvidia/nemotron-3.5-bolt-e4b"
).strip()

NVIDIA_BASE_URL = os.getenv(
    "NVIDIA_BASE_URL",
    "https://integrate.api.nvidia.com/v1"
).rstrip("/")

MAX_OUTPUT_TOKENS = int(os.getenv("MAX_OUTPUT_TOKENS", "700"))
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5500,http://127.0.0.1:5500,https://nitish120320022.github.io",
    ).split(",")
    if origin.strip()
]

app = FastAPI(
    title="Nitish Nama Portfolio Chat API",
    version="1.0.0",
    description="Server-side AI chat endpoint for the portfolio website.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2_000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=12)


class ChatResponse(BaseModel):
    reply: str


# Basic per-process guardrail. For multi-worker/production deployments, use a
# gateway or shared Redis rate limiter because this in-memory counter is local.
_REQUESTS: dict[str, deque[float]] = defaultdict(deque)
WINDOW_SECONDS = 60
MAX_REQUESTS_PER_WINDOW = 6


def _check_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    timestamps = _REQUESTS[client_ip]
    while timestamps and now - timestamps[0] > WINDOW_SECONDS:
        timestamps.popleft()
    if len(timestamps) >= MAX_REQUESTS_PER_WINDOW:
        raise HTTPException(
            status_code=429,
            detail="Too many messages in a short time. Please wait a moment and try again.",
        )
    timestamps.append(now)


def _extract_output_text(payload: dict) -> str:
    """Read text output from the Responses API response structure."""
    direct_text = payload.get("output_text")
    if isinstance(direct_text, str) and direct_text.strip():
        return direct_text.strip()

    chunks: list[str] = []
    for item in payload.get("output", []):
        if item.get("type") != "message":
            continue
        for content_item in item.get("content", []):
            if content_item.get("type") == "output_text":
                text = content_item.get("text", "")
                if isinstance(text, str) and text.strip():
                    chunks.append(text.strip())
    return "\n".join(chunks).strip()


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "portfolio-chatbot",
        "ai_configured": bool(NVIDIA_API_KEY),
        "provider": "NVIDIA",
        "model": NVIDIA_MODEL
    }


@app.post("/api/chat", response_model=ChatResponse)
async def chat(body: ChatRequest, request: Request):

    _check_rate_limit(request)

    if not NVIDIA_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="NVIDIA API is not configured."
        )

    if body.messages[-1].role != "user":
        raise HTTPException(
            status_code=422,
            detail="The last message must be from the visitor."
        )

    messages = [
        {
            "role": "system",
            "content": PORTFOLIO_ASSISTANT_INSTRUCTIONS
        }
    ]

    messages.extend([
        {
            "role": message.role,
            "content": message.content
        }
        for message in body.messages[-12:]
    ])

    
    request_body = {
        "model": NVIDIA_MODEL,
        "messages": messages,
        "temperature": 0.2,
        "top_p": 0.95,
        "max_tokens": MAX_OUTPUT_TOKENS,
        "stream": False,
        "chat_template_kwargs": {
            "enable_thinking": False
        }
    }

    timeout = httpx.Timeout(60.0, connect=10.0)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:

            response = await client.post(
                f"{NVIDIA_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {NVIDIA_API_KEY}",
                    "Content-Type": "application/json"
                },
                json=request_body
            )

        response.raise_for_status()

        payload = response.json()

        reply = (
            payload.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
        )

        if not reply:
            raise HTTPException(
                status_code=502,
                detail="Empty response from NVIDIA."
            )

        return ChatResponse(reply=reply)

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="NVIDIA API request timed out."
        )

    except httpx.HTTPStatusError as exc:
        logger.error(
            "NVIDIA API Error | Status: %s | Response: %s",
            exc.response.status_code,
            exc.response.text[:3000]
        )

        raise HTTPException(
            status_code=502,
            detail="NVIDIA AI service request failed."
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="Unable to connect to NVIDIA AI service."
        )
