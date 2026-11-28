"""Department alerts and citizen notifications (PRD §6.7, §6.8).

The delivery providers are not chosen yet (docs/OPEN-QUESTIONS.md #3), so each
channel is a thin adapter that reports ``failed`` with a clear detail when its
credentials are absent. Phase 4 fills in the provider calls; the call sites and
the notification_log contract do not change.
"""

from dataclasses import dataclass

from app.core.config import get_settings
from app.core.errors import ServiceNotConfigured
from app.services import elevenlabs


@dataclass(frozen=True)
class DeliveryResult:
    channel: str
    status: str  # queued | sent | failed
    detail: str


async def send_whatsapp(to_phone: str, body: str) -> DeliveryResult:
    settings = get_settings()
    if not (settings.whatsapp_api_token and settings.whatsapp_phone_number_id):
        return DeliveryResult("whatsapp", "failed", "WhatsApp provider not configured.")
    # Provider call is added in Phase 4 once the provider is confirmed.
    raise ServiceNotConfigured("WhatsApp delivery")


async def send_sms(to_phone: str, body: str) -> DeliveryResult:
    settings = get_settings()
    if not (settings.sms_api_key and settings.sms_sender_id):
        return DeliveryResult("sms", "failed", "SMS provider not configured.")
    raise ServiceNotConfigured("SMS delivery")


async def send_email(to_email: str, subject: str, body: str) -> DeliveryResult:
    settings = get_settings()
    if not (settings.email_api_key and settings.email_from):
        return DeliveryResult("email", "failed", "Email provider not configured.")
    raise ServiceNotConfigured("Email delivery")


async def send_voice(to_phone: str, text: str) -> DeliveryResult:
    """Generate the voice message, then deliver it over the messaging channel."""
    if not elevenlabs.is_configured():
        return DeliveryResult("voice", "failed", "ElevenLabs not configured.")
    await elevenlabs.synthesize(text)
    # Delivery of the rendered audio follows the messaging provider (Phase 4).
    if not (get_settings().whatsapp_api_token and get_settings().whatsapp_phone_number_id):
        return DeliveryResult("voice", "failed", "Voice delivery channel not configured.")
    raise ServiceNotConfigured("Voice delivery")


def completion_message(complaint_reference: str, completion_note: str) -> str:
    """The written and spoken outcome text (language: OPEN-QUESTIONS #9)."""
    return (
        f"Your complaint {complaint_reference} has been completed by the Municipal Corporation. "
        f"Outcome: {completion_note.strip()}"
    )
