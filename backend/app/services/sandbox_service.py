from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Incident, ResponseAction
from app.services.audit_service import log_audit
from app.services.policy_service import load_policy

BLOCKING = ("block_ip", "isolate_host")


def _expiry(action: ResponseAction) -> datetime:
    minutes = load_policy().get("block_duration_minutes", 60)
    return action.executed_at + timedelta(minutes=minutes)


def expire_old(db: Session) -> None:
    """Mark executed blocks as expired once their time is up."""
    now = datetime.now(timezone.utc)
    rows = db.scalars(
        select(ResponseAction).where(
            ResponseAction.status == "executed",
            ResponseAction.action_type.in_(BLOCKING),
        )
    ).all()
    changed = False
    for a in rows:
        if a.executed_at and _expiry(a) <= now:
            a.status = "expired"
            log_audit(db, "system", "action_expired", "response_action", a.id,
                      {"target": a.target, "action": a.action_type})
            changed = True
    if changed:
        db.commit()


def execute_action(db: Session, action_id: int, username: str):
    """Returns (action, state): done, not_found or not_approved."""
    action = db.scalar(
        select(ResponseAction).where(ResponseAction.id == action_id).with_for_update()
    )
    if action is None:
        return None, "not_found"
    if action.status != "approved":
        return action, "not_approved"

    action.status = "executed"
    action.executed_at = datetime.now(timezone.utc)

    incident = db.get(Incident, action.incident_id)
    if incident and incident.status == "awaiting_approval":
        incident.status = "investigating"

    log_audit(db, username, "action_executed", "response_action", action.id,
              {"incident_id": action.incident_id, "action": action.action_type,
               "target": action.target, "sandbox": True})
    db.commit()
    db.refresh(action)
    return action, "done"


def rollback_action(db: Session, action_id: int, username: str):
    """Returns (action, state): done, not_found or not_executed."""
    action = db.scalar(
        select(ResponseAction).where(ResponseAction.id == action_id).with_for_update()
    )
    if action is None:
        return None, "not_found"
    if action.status != "executed":
        return action, "not_executed"

    action.status = "rolled_back"
    action.rolled_back_at = datetime.now(timezone.utc)
    log_audit(db, username, "action_rolled_back", "response_action", action.id,
              {"incident_id": action.incident_id, "action": action.action_type,
               "target": action.target, "sandbox": True})
    db.commit()
    db.refresh(action)
    return action, "done"


def active_blocks(db: Session) -> list[dict]:
    """The sandbox blocklist: executed blocks that have not expired or been rolled back."""
    expire_old(db)
    rows = db.scalars(
        select(ResponseAction)
        .where(ResponseAction.status == "executed", ResponseAction.action_type.in_(BLOCKING))
        .order_by(ResponseAction.executed_at.desc())
    ).all()
    return [
        {
            "action_id": a.id,
            "incident_id": a.incident_id,
            "action_type": a.action_type,
            "target": a.target,
            "executed_at": a.executed_at,
            "expires_at": _expiry(a),
            "sandbox": True,
        }
        for a in rows
    ]