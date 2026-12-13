from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token, verify_password
from app.models import User


def authenticate(db: Session, username: str, password: str) -> dict | None:
    """Return token data if the credentials are right, otherwise None."""
    user = db.scalar(select(User).where(User.username == username))
    if user is None or not user.is_active:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return {
        "access_token": create_access_token(user.username, user.role.name),
        "username": user.username,
        "role": user.role.name,
    }