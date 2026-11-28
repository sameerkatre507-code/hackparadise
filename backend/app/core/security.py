"""Supabase JWT verification and the role guards (PRD §6, §8, §9).

Citizen and admin both authenticate through Supabase Auth. The backend never
trusts the client: it verifies the signature, the expiry and the audience of
every token, reads the email claim, and enforces the single-admin rule on the
server for every admin route.
"""

import secrets
from dataclasses import dataclass, field
from typing import Any

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings
from app.core.errors import FORBIDDEN, UNAUTHORIZED, ApiError

_bearer = HTTPBearer(auto_error=False, description="Supabase access token")


@dataclass(frozen=True)
class CurrentUser:
    """The verified identity behind a request."""

    id: str
    email: str | None
    role: str
    claims: dict[str, Any] = field(default_factory=dict, repr=False)


def _decode(token: str) -> dict[str, Any]:
    settings = get_settings()
    try:
        return jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
            options={"require": ["exp", "sub"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise ApiError(401, UNAUTHORIZED, "Your session has expired. Sign in again.") from exc
    except jwt.PyJWTError as exc:
        raise ApiError(401, UNAUTHORIZED, "Invalid session token.") from exc


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> CurrentUser:
    """Verify the Supabase JWT on every non-cron request (PRD §9)."""
    if credentials is None or not credentials.credentials:
        raise ApiError(401, UNAUTHORIZED, "Authentication required.")

    claims = _decode(credentials.credentials)
    subject = claims.get("sub")
    if not isinstance(subject, str) or not subject:
        raise ApiError(401, UNAUTHORIZED, "Invalid session token.")

    email = claims.get("email")
    role = claims.get("role") or "authenticated"
    user = CurrentUser(
        id=subject,
        email=email if isinstance(email, str) else None,
        role=str(role),
        claims=claims,
    )
    request.state.user = user
    return user


def is_admin_email(email: str | None) -> bool:
    """Single-admin rule (PRD §2, §9). Case/whitespace tolerant, no DB trust."""
    if not email:
        return False
    return email.strip().lower() == get_settings().admin_email.strip().lower()


async def require_admin(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    """Admin guard applied server-side to every /api/admin/* route."""
    if user.role not in ("authenticated", "admin"):
        raise ApiError(403, FORBIDDEN, "Admin access is restricted.")
    if not is_admin_email(user.email):
        raise ApiError(403, FORBIDDEN, "This account is not authorised for the admin dashboard.")
    return user


async def require_cron_secret(request: Request) -> None:
    """CRON_SECRET guard for the single unauthenticated route (PRD §6.7, §9).

    Vercel Cron sends `Authorization: Bearer $CRON_SECRET`; an explicit
    `x-cron-secret` header is accepted for manual/protected runs.
    """
    expected = get_settings().cron_secret
    presented = request.headers.get("x-cron-secret") or ""
    authorization = request.headers.get("authorization") or ""
    if authorization.lower().startswith("bearer "):
        presented = authorization[7:].strip() or presented

    if not expected or not presented or not secrets.compare_digest(presented, expected):
        raise ApiError(401, UNAUTHORIZED, "Cron authorisation required.")
