from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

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