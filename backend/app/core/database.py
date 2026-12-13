from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """Every table class in app/models inherits from this."""


def get_db():
    """FastAPI dependency: opens a session for one request, then always closes it."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()