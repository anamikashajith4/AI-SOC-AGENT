from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session
from app.services.audit_service import log_audit

from app.models import Detection, Event, Incident, IncidentEvent

WINDOW = timedelta(minutes=5)
RANK = {"low": 0, "medium": 1, "high": 2, "critical": 3}


def assign_to_incident(db: Session, event: Event, detection: Detection) -> Incident:
    """Put a malicious event into an open incident from the same source, or open a new one."""
    now = datetime.now(timezone.utc)
    incident = db.scalar(
        select(Incident)
        .where(
            Incident.src_ip == event.src_ip,
            Incident.status != "resolved",
            Incident.last_seen >= now - WINDOW,
        )
        .order_by(Incident.last_seen.desc())
    )

    if incident is None:
        incident = Incident(
            title=f"Suspicious activity from {event.src_ip}",
            src_ip=event.src_ip,
            severity=detection.severity,
            status="new",
            alert_count=1,
            worst_score=detection.anomaly_score,
            first_seen=now,
            last_seen=now,
        )
        db.add(incident)
        db.flush()  # gives the incident its id
    else:
        incident.alert_count += 1
        incident.last_seen = now
        if detection.anomaly_score < incident.worst_score:
            incident.worst_score = detection.anomaly_score
        if RANK[detection.severity] > RANK[incident.severity]:
            incident.severity = detection.severity

    db.add(IncidentEvent(incident_id=incident.id, event_id=event.id))
    return incident

def list_incidents(db: Session, status: str | None = None,
                   severity: str | None = None, limit: int = 50) -> list[Incident]:
    q = select(Incident).order_by(Incident.last_seen.desc()).limit(min(limit, 200))
    if status:
        q = q.where(Incident.status == status)
    if severity:
        q = q.where(Incident.severity == severity)
    return list(db.scalars(q))


def get_incident_detail(db: Session, incident_id: int):
    incident = db.get(Incident, incident_id)
    if incident is None:
        return None
    rows = db.execute(
        select(Event, Detection)
        .join(IncidentEvent, IncidentEvent.event_id == Event.id)
        .join(Detection, Detection.event_id == Event.id)
        .where(IncidentEvent.incident_id == incident_id)
        .order_by(Event.timestamp)
    ).all()
    events = [
        {
            "event_id": e.id, "timestamp": e.timestamp, "protocol": e.protocol,
            "service": e.service, "flag": e.flag, "src_bytes": e.src_bytes,
            "dst_bytes": e.dst_bytes, "num_failed_logins": e.num_failed_logins,
            "anomaly_score": d.anomaly_score, "severity": d.severity,
        }
        for e, d in rows
    ]
    return incident, events

def resolve_incident(db: Session, incident_id: int, username: str,
                     resolution: str, note: str | None) -> Incident | None:
    incident = db.get(Incident, incident_id)
    if incident is None:
        return None
    incident.status = "resolved"
    incident.resolution = resolution
    incident.resolution_note = note
    incident.resolved_by = username
    incident.resolved_at = datetime.now(timezone.utc)
    log_audit(db, username, "incident_resolved", "incident", incident.id,
              {"resolution": resolution, "has_note": bool(note)})
    db.commit()
    db.refresh(incident)
    return incident