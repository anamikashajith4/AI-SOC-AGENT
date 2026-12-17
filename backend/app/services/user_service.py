from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import Role, User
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