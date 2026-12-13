from getpass import getpass

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import Role, User


def create_admin() -> None:
    username = input("Admin username: ").strip()
    password = getpass("Admin password: ")
    if len(username) < 3 or len(password) < 8:
        print("Username needs 3+ characters and password 8+ characters.")
        return

    with SessionLocal() as db:
        if db.scalar(select(User).where(User.username == username)):
            print("That username already exists.")
            return
        admin_role = db.scalar(select(Role).where(Role.name == "admin"))
        db.add(User(username=username, password_hash=hash_password(password), role_id=admin_role.id))
        db.commit()
        print(f"Admin '{username}' created.")


if __name__ == "__main__":
    create_admin()
    