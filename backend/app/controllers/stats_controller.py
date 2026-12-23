from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.services.stats_service import get_overview, get_stats

router = APIRouter(prefix="/stats", tags=["stats"])


@router.get("")
def stats(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    return get_stats(db)


@router.get("/overview")
def overview(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    return get_overview(db)