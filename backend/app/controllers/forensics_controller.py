from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.schemas.forensics import ReportListOut, ReportOut
from app.services import ai_explain_service, forensics_service
from app.services.llm_writer import LLMError

router = APIRouter(tags=["forensics"])


@router.post("/incidents/{incident_id}/investigate", response_model=ReportOut)
def investigate(incident_id: int, db: Session = Depends(get_db),
                user: dict = Depends(require_roles("analyst", "admin"))):
    report = forensics_service.investigate_incident(db, incident_id)
    if report is None:
        raise HTTPException(status_code=404, detail="Incident not found or has no events")
    return report


@router.get("/incidents/{incident_id}/report", response_model=ReportOut)
def report(incident_id: int, db: Session = Depends(get_db),
           user: dict = Depends(get_current_user)):
    found = forensics_service.get_report(db, incident_id)
    if found is None:
        raise HTTPException(status_code=404, detail="No report for this incident yet")
    return found


@router.get("/reports", response_model=list[ReportListOut])
def reports(limit: int = 50, db: Session = Depends(get_db),
            user: dict = Depends(get_current_user)):
    return forensics_service.list_reports(db, limit)


@router.post("/incidents/{incident_id}/explain-ai", response_model=ReportOut)
def explain_ai(incident_id: int, db: Session = Depends(get_db),
               user: dict = Depends(require_roles("analyst", "admin"))):
    try:
        found, state = ai_explain_service.explain(db, incident_id, user["username"])
    except LLMError as e:
        raise HTTPException(status_code=503, detail=str(e))
    if state == "not_found":
        raise HTTPException(status_code=404, detail="Incident not found")
    if state == "no_report":
        raise HTTPException(status_code=409, detail="Investigate this incident first")
    if state == "quota":
        raise HTTPException(
            status_code=429,
            detail="The daily AI limit was reached. The rule-based report is still available.",
        )
    return found