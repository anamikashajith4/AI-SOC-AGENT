from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.schemas.event import EventOut
from app.services.alert_service import list_events

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[EventOut])
def events(malicious_only: bool = True, severity: str | None = None,
           limit: int = 50, db: Session = Depends(get_db),
           user: dict = Depends(get_current_user)):
    return list_events(db, malicious_only, severity, limit)