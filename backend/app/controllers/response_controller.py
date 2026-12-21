from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.schemas.response import ActionOut
from app.services import response_service

router = APIRouter(tags=["response"])


@router.post("/incidents/{incident_id}/propose-action", response_model=ActionOut)
def propose(incident_id: int, db: Session = Depends(get_db),
            user: dict = Depends(require_roles("analyst", "admin"))):
    action, state = response_service.propose_action(db, incident_id)
    if state == "not_found":
        raise HTTPException(status_code=404, detail="Incident not found")
    if state == "no_report":
        raise HTTPException(status_code=409, detail="Investigate this incident first")
    return action


@router.get("/incidents/{incident_id}/actions", response_model=list[ActionOut])
def incident_actions(incident_id: int, db: Session = Depends(get_db),
                     user: dict = Depends(get_current_user)):
    return response_service.actions_for_incident(db, incident_id)


@router.get("/actions", response_model=list[ActionOut])
def actions(status: str | None = None, limit: int = 100, db: Session = Depends(get_db),
            user: dict = Depends(get_current_user)):
    return response_service.list_actions(db, status, limit)