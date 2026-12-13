from sqlalchemy import select

from app.core.database import SessionLocal
from app.models import Role

ROLES = ["analyst", "admin"]


def seed_roles() -> None:
    with SessionLocal() as db:
        for name in ROLES:
            exists = db.scalar(select(Role).where(Role.name == name))
            if exists is None:
                db.add(Role(name=name))
                print(f"created role: {name}")
            else:
                print(f"role already exists: {name}")
        db.commit()


if __name__ == "__main__":
    seed_roles()