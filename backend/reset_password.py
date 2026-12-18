from getpass import getpass

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import User


def reset_password() -> None:
    username = input("Username to reset: ").strip()
    password = getpass("New password (8+ characters): ")
    if len(password) < 8:
        print("Password needs 8 or more characters.")
        return

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == username))
        if user is None:
            print("No such user.")
            return
        user.password_hash = hash_password(password)
        db.commit()
        print(f"Password updated for '{username}'.")


if __name__ == "__main__":
    reset_password()