from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.schemas.response import ActionOut, DecisionNote
from app.services import response_service, sandbox_service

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
    sandbox_service.expire_old(db)
    return response_service.list_actions(db, status, limit)


def _decide(action_id: int, decision: str, body: DecisionNote, db: Session, user: dict):
    note = body.note.strip() if body.note else None
    action, state = response_service.decide_action(db, action_id, user["username"], decision, note)
    if state == "not_found":
        raise HTTPException(status_code=404, detail="Action not found")
    if state == "not_pending":
        raise HTTPException(status_code=409, detail=f"Action is already {action.status}")
    return action


@router.post("/actions/{action_id}/approve", response_model=ActionOut)
def approve(action_id: int, body: DecisionNote = DecisionNote(), db: Session = Depends(get_db),
            user: dict = Depends(require_roles("analyst", "admin"))):
    return _decide(action_id, "approved", body, db, user)


@router.post("/actions/{action_id}/reject", response_model=ActionOut)
def reject(action_id: int, body: DecisionNote = DecisionNote(), db: Session = Depends(get_db),
           user: dict = Depends(require_roles("analyst", "admin"))):
    return _decide(action_id, "rejected", body, db, user)


@router.post("/actions/{action_id}/execute", response_model=ActionOut)
def execute(action_id: int, db: Session = Depends(get_db),
            user: dict = Depends(require_roles("analyst", "admin"))):
    action, state = sandbox_service.execute_action(db, action_id, user["username"])
    if state == "not_found":
        raise HTTPException(status_code=404, detail="Action not found")
    if state == "not_approved":
        raise HTTPException(status_code=409, detail=f"Action is {action.status}, not approved")
    return action


@router.post("/actions/{action_id}/rollback", response_model=ActionOut)
def rollback(action_id: int, db: Session = Depends(get_db),
             user: dict = Depends(require_roles("analyst", "admin"))):
    action, state = sandbox_service.rollback_action(db, action_id, user["username"])
    if state == "not_found":
        raise HTTPException(status_code=404, detail="Action not found")
    if state == "not_executed":
        raise HTTPException(status_code=409, detail=f"Action is {action.status}, not executed")
    return action


@router.get("/sandbox/blocked")
def blocked(db: Session = Depends(get_db), user: dict = Depends(get_current_user)):
    return sandbox_service.active_blocks(db)