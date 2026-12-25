from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import Approval, Role, User
from app.services.audit_service import log_audit


def to_out(user: User) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "role": user.role.name,
        "is_active": user.is_active,
        "created_at": user.created_at,
    }


def list_users(db: Session) -> list[dict]:
    return [to_out(u) for u in db.scalars(select(User).order_by(User.id))]


def create_user(db: Session, actor: str, username: str, password: str, role: str) -> dict | None:
    """Return the new user, or None if the username is already taken."""
    if db.scalar(select(User).where(User.username == username)):
        return None
    role_row = db.scalar(select(Role).where(Role.name == role))
    user = User(username=username, password_hash=hash_password(password), role_id=role_row.id)
    db.add(user)
    db.flush()
    log_audit(db, actor, "user_created", "user", user.id, {"username": username, "role": role})
    db.commit()
    db.refresh(user)
    return to_out(user)


def update_user(db: Session, actor: str, user_id: int, role: str | None, is_active: bool | None):
    """Returns (user, state): done, not_found or self."""
    user = db.get(User, user_id)
    if user is None:
        return None, "not_found"
    if user.username == actor and ((role and role != user.role.name) or is_active is False):
        return None, "self"

    if role and role != user.role.name:
        old = user.role.name
        user.role_id = db.scalar(select(Role).where(Role.name == role)).id
        log_audit(db, actor, "user_role_changed", "user", user.id,
                  {"username": user.username, "from": old, "to": role})
    if is_active is not None and is_active != user.is_active:
        user.is_active = is_active
        log_audit(db, actor, "user_enabled" if is_active else "user_disabled", "user", user.id,
                  {"username": user.username})
    db.commit()
    db.refresh(user)
    return to_out(user), "done"


def reset_password(db: Session, actor: str, user_id: int, password: str):
    user = db.get(User, user_id)
    if user is None:
        return "not_found"
    user.password_hash = hash_password(password)
    log_audit(db, actor, "user_password_reset", "user", user.id, {"username": user.username})
    db.commit()
    return "done"


def delete_user(db: Session, actor: str, user_id: int):
    """Returns a state: done, not_found, self or has_history."""
    user = db.get(User, user_id)
    if user is None:
        return "not_found"
    if user.username == actor:
        return "self"
    decisions = db.scalar(select(func.count(Approval.id)).where(Approval.user_id == user.id)) or 0
    if decisions:
        return "has_history"
    log_audit(db, actor, "user_deleted", "user", user.id, {"username": user.username})
    db.delete(user)
    db.commit()
    return "done"