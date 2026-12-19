from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.schemas.forensics import ReportOut
from app.services import forensics_service

router = APIRouter(prefix="/incidents", tags=["forensics"])


@router.post("/{incident_id}/investigate", response_model=ReportOut)
def investigate(incident_id: int, db: Session = Depends(get_db),
                user: dict = Depends(require_roles("analyst", "admin"))):
    report = forensics_service.investigate_incident(db, incident_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Incident not found or has no events")
    return report


@router.get("/{incident_id}/report", response_model=ReportOut)
def report(incident_id: int, db: Session = Depends(get_db),
           user: dict = Depends(get_current_user)):
    found = forensics_service.get_report(db, incident_id)
    if found is None:
        raise HTTPException(status_code=404, detail="No report for this incident yet")
    return found