from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Detection, Event


def list_events(db: Session, malicious_only: bool = True,
                severity: str | None = None, limit: int = 50) -> list[dict]:
    q = (
        select(Event, Detection)
        .join(Detection, Detection.event_id == Event.id)
        .order_by(Event.id.desc())
        .limit(min(limit, 200))
    )
    if malicious_only:
        q = q.where(Detection.is_malicious.is_(True))
    if severity:
        q = q.where(Detection.severity == severity)

    return [
        {
            "event_id": e.id, "timestamp": e.timestamp, "src_ip": e.src_ip,
            "protocol": e.protocol, "service": e.service, "flag": e.flag,
            "src_bytes": e.src_bytes, "dst_bytes": e.dst_bytes,
            "num_failed_logins": e.num_failed_logins,
            "anomaly_score": d.anomaly_score, "is_malicious": d.is_malicious,
            "severity": d.severity,
            "sim_label": e.sim_label,  # demo grading only, never used by the detector
        }
        for e, d in db.execute(q).all()
    ]