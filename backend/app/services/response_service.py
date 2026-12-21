from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ForensicReport, Incident, ResponseAction
from app.services.audit_service import log_audit
from app.services.policy_service import decide

OPEN_STATUSES = ("proposed", "approved")


def propose_action(db: Session, incident_id: int):
    """Return (action, state). State is: created, exists, not_found or no_report."""
    incident = db.get(Incident, incident_id)
    if incident is None:
        return None, "not_found"

    report = db.scalar(select(ForensicReport).where(ForensicReport.incident_id == incident_id))
    if report is None:
        return None, "no_report"

    existing = db.scalar(
        select(ResponseAction).where(
            ResponseAction.incident_id == incident_id,
            ResponseAction.status.in_(OPEN_STATUSES),
        )
    )
    if existing:
        return existing, "exists"

    d = decide(incident.severity, report.attack_type, incident.src_ip)
    needs_approval = d["requires_approval"]
    action = ResponseAction(
        incident_id=incident_id,
        action_type=d["action_type"],
        target=incident.src_ip,
        reason=d["reason"],
        requires_approval=needs_approval,
        status="proposed" if needs_approval else "executed",
        executed_at=None if needs_approval else datetime.now(timezone.utc),
    )
    db.add(action)
    db.flush()

    if needs_approval and incident.status != "resolved":
        incident.status = "awaiting_approval"

    log_audit(db, "response_agent", "action_proposed", "response_action", action.id,
              {"incident_id": incident_id, "action": action.action_type,
               "target": action.target, "requires_approval": needs_approval})
    db.commit()
    db.refresh(action)
    return action, "created"


def list_actions(db: Session, status: str | None = None, limit: int = 100):
    q = select(ResponseAction).order_by(ResponseAction.id.desc()).limit(min(limit, 200))
    if status:
        q = q.where(ResponseAction.status == status)
    return list(db.scalars(q))


def actions_for_incident(db: Session, incident_id: int):
    return list(db.scalars(
        select(ResponseAction)
        .where(ResponseAction.incident_id == incident_id)
        .order_by(ResponseAction.id.desc())
    ))