from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.audit_service import list_audit

router = APIRouter(tags=["audit"])


@router.get("/audit")
def audit(limit: int = 50, db: Session = Depends(get_db),
          user: dict = Depends(get_current_user)):
    return list_audit(db, limit)