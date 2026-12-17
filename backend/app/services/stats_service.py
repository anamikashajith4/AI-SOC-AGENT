from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Detection, Event, Incident


def get_stats(db: Session) -> dict:
    total = db.scalar(select(func.count(Event.id))) or 0
    flagged = db.scalar(
        select(func.count(Detection.id)).where(Detection.is_malicious.is_(True))
    ) or 0
    critical = db.scalar(
        select(func.count(Detection.id)).where(
            Detection.is_malicious.is_(True), Detection.severity == "critical"
        )
    ) or 0
    open_incidents = db.scalar(
        select(func.count(Incident.id)).where(Incident.status != "resolved")
    ) or 0

    # Grading only: compare the hidden simulation label with the detector's decision
    attacks_total = db.scalar(
        select(func.count(Event.id)).where(Event.sim_label != "normal")
    ) or 0
    attacks_caught = db.scalar(
        select(func.count(Event.id))
        .join(Detection, Detection.event_id == Event.id)
        .where(Event.sim_label != "normal", Detection.is_malicious.is_(True))
    ) or 0

    return {
        "logs_processed": total,
        "events_flagged": flagged,
        "critical_alerts": critical,
        "open_incidents": open_incidents,
        "simulated_attacks_total": attacks_total,
        "simulated_attacks_caught": attacks_caught,
    }