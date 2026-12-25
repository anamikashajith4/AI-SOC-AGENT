from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.lockout import MAX_ATTEMPTS, WINDOW, locked_until
from app.core.security import create_access_token, hash_password, verify_password
from app.models import AuditLog, User
from app.services.audit_service import log_audit

_DUMMY_HASH = hash_password("not-a-real-password")  # keeps timing similar for unknown users


def _recent_failures(db: Session, name: str, now: datetime) -> list[datetime]:
    since = now - WINDOW
    last_ok = db.scalar(
        select(func.max(AuditLog.timestamp)).where(
            AuditLog.event_type == "login_success", AuditLog.actor == name
        )
    )
    if last_ok and last_ok > since:
        since = last_ok  # a successful sign-in clears the count
    return list(db.scalars(
        select(AuditLog.timestamp)
        .where(AuditLog.event_type == "login_failed", AuditLog.actor == name,
               AuditLog.timestamp > since)
        .order_by(AuditLog.timestamp.desc())
        .limit(MAX_ATTEMPTS)
    ))


def authenticate(db: Session, username: str, password: str, ip: str):
    """Returns (token_data, state, retry_seconds). State is ok, invalid or locked."""
    name = username[:80]
    now = datetime.now(timezone.utc)

    until = locked_until(_recent_failures(db, name, now), now)
    if until:
        return None, "locked", int((until - now).total_seconds()) + 1

    user = db.scalar(select(User).where(User.username == name))
    if user is None:
        verify_password(password, _DUMMY_HASH)
        good = False
    else:
        good = verify_password(password, user.password_hash) and user.is_active

    if not good:
        log_audit(db, name, "login_failed", "login", None, {"ip": ip})
        db.commit()
        return None, "invalid", 0

    log_audit(db, user.username, "login_success", "user", user.id, {"ip": ip})
    db.commit()
    return {
        "access_token": create_access_token(user.username, user.role.name),
        "username": user.username,
        "role": user.role.name,
    }, "ok", 0