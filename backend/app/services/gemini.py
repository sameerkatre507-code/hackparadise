"""Gemini photo analysis — backend only (PRD §6.3, §9).

Returns the structured contract from PRD §6.3:
``issue_detected``, ``category``, ``severity``, ``summary``, ``confidence``.
Never called from a browser.
"""

import base64
import json
from dataclasses import dataclass
from typing import Any

import httpx

from app.core.config import get_settings
from app.core.errors import UPSTREAM_ERROR, ApiError, ServiceNotConfigured

_MODEL = "gemini-2.5-flash"
_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
_TIMEOUT = httpx.Timeout(25.0, connect=10.0)

_ALLOWED_CATEGORIES = {"sanitation", "electrical", "roads", "water", "unknown"}
_ALLOWED_SEVERITIES = {"none", "medium", "high"}

_RESPONSE_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "issue_detected": {"type": "boolean"},
        "category": {
            "type": "string",
            "enum": ["sanitation", "electrical", "roads", "water", "unknown"],
        },
        "severity": {"type": "string", "enum": ["none", "medium", "high"]},
        "summary": {"type": "string"},
        "confidence": {"type": "number"},
    },
    "required": ["issue_detected", "category", "severity", "summary", "confidence"],
}

_PROMPT = """You are the verification step of a municipal complaint system.
Look at the photo and decide whether it shows a real civic problem that a
municipal corporation must fix.

Categories:
- sanitation: garbage, overflowing bins, uncleaned public area, dead animal
- electrical: streetlight faults, exposed wires, damaged poles/transformers
- roads: potholes, broken footpaths, road damage or obstruction
- water: leaks, burst pipes, no supply, contaminated water
- unknown: the photo does not clearly show any of these

Severity reflects how much of the problem is visible:
- none: no real civic issue is visible
- medium: a small or contained problem
- high: a large, severe or hazardous problem

A photo of a person, a pet, an indoor room, a wall, or a normal street with no
defect must return issue_detected=false, severity="none", category="unknown".
Base the answer only on what is visible. Reply with JSON only."""


@dataclass(frozen=True)
class GeminiResult:
    issue_detected: bool
    category: str
    severity: str
    summary: str
    confidence: float
    raw: dict[str, Any]

    def as_json(self) -> dict[str, Any]:
        return {
            "issue_detected": self.issue_detected,
            "category": self.category,
            "severity": self.severity,
            "summary": self.summary,
            "confidence": self.confidence,
        }


def is_configured() -> bool:
    return bool(get_settings().gemini_api_key)


async def analyze(
    *,
    image: bytes,
    content_type: str,
    latitude: float,
    longitude: float,
    captured_at: str,
    citizen_text: str | None = None,
) -> GeminiResult:
    """Send the photo (and optional citizen description) to Gemini."""
    settings = get_settings()
    if not settings.gemini_api_key:
        raise ServiceNotConfigured("Gemini photo analysis")

    context = (
        f"Photo captured at {captured_at} at latitude {latitude}, longitude {longitude}.\n"
    )
    if citizen_text:
        context += (
            "The citizen described the problem as: "
            f"\"{citizen_text.strip()[:500]}\". Use this to disambiguate, "
            "but reject it if the photo shows no real issue.\n"
        )

    body = {
        "contents": [
            {
                "role": "user",
                "parts": [
                    {"text": _PROMPT + "\n" + context},
                    {
                        "inline_data": {
                            "mime_type": content_type,
                            "data": base64.b64encode(image).decode("ascii"),
                        }
                    },
                ],
            }
        ],
        "generationConfig": {
            "temperature": 0.1,
            "responseMimeType": "application/json",
            "responseSchema": _RESPONSE_SCHEMA,
        },
    }

    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            response = await client.post(
                _ENDPOINT.format(model=_MODEL),
                json=body,
                headers={"x-goog-api-key": settings.gemini_api_key},
            )
    except httpx.HTTPError as exc:
        raise ApiError(502, UPSTREAM_ERROR, "Photo analysis is unavailable right now.") from exc

    if response.status_code >= 400:
        raise ApiError(502, UPSTREAM_ERROR, "Photo analysis failed. Try again.")

    return _parse(response.json())


def _parse(payload: dict[str, Any]) -> GeminiResult:
    try:
        text = payload["candidates"][0]["content"]["parts"][0]["text"]
        data = json.loads(text)
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        raise ApiError(502, UPSTREAM_ERROR, "Photo analysis returned an unusable result.") from exc

    category = str(data.get("category", "unknown")).lower()
    severity = str(data.get("severity", "none")).lower()
    try:
        confidence = float(data.get("confidence", 0))
    except (TypeError, ValueError):
        confidence = 0.0

    return GeminiResult(
        issue_detected=bool(data.get("issue_detected", False)),
        category=category if category in _ALLOWED_CATEGORIES else "unknown",
        severity=severity if severity in _ALLOWED_SEVERITIES else "none",
        summary=str(data.get("summary", ""))[:500],
        confidence=max(0.0, min(1.0, confidence)),
        raw=data,
    )
