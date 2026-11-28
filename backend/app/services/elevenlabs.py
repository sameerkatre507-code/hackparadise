"""ElevenLabs voice message generation — backend only (PRD §6.8, §9)."""

import httpx

from app.core.config import get_settings
from app.core.errors import UPSTREAM_ERROR, ApiError, ServiceNotConfigured

# Default multilingual voice; the exact voice is an open item
# (docs/OPEN-QUESTIONS.md #9 covers language, the voice ID follows it).
VOICE_ID = "21m00Tcm4TlvDq8ikWAM"
_TIMEOUT = httpx.Timeout(45.0, connect=10.0)


def is_configured() -> bool:
    return bool(get_settings().elevenlabs_api_key)


async def synthesize(text: str) -> bytes:
    """Render the completion message as speech (mp3 bytes)."""
    settings = get_settings()
    if not settings.elevenlabs_api_key:
        raise ServiceNotConfigured("ElevenLabs voice")

    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            response = await client.post(
                f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}",
                json={
                    "text": text,
                    "model_id": "eleven_multilingual_v2",
                    "voice_settings": {"stability": 0.4, "similarity_boost": 0.75},
                },
                headers={
                    "xi-api-key": settings.elevenlabs_api_key,
                    "Accept": "audio/mpeg",
                },
            )
    except httpx.HTTPError as exc:
        raise ApiError(502, UPSTREAM_ERROR, "Voice generation is unavailable.") from exc

    if response.status_code >= 400:
        raise ApiError(502, UPSTREAM_ERROR, "Voice generation failed.")
    return response.content
