import random
from app.services.incident_service import assign_to_incident
from sqlalchemy.orm import Session

from app.models import Detection, Event
from app.services.detection_service import explain_log, score_log

# Simulated addresses (reserved documentation ranges, not real machines)
ATTACKER_IPS = ["203.0.113.14", "203.0.113.57", "198.51.100.23"]
INTERNAL_IPS = [f"192.168.1.{n}" for n in range(10, 200)]


def simulated_ip(is_attack: bool) -> str:
    return random.choice(ATTACKER_IPS if is_attack else INTERNAL_IPS)


def process_log(db: Session, log: dict) -> tuple[Event, Detection]:
    """Score one log, then save the event and its detection."""
    result = score_log(log)
    event = Event(
        src_ip=simulated_ip(bool(log.get("is_attack_injected"))),
        protocol=log["protocol_type"],
        service=log["service"],
        flag=log["flag"],
        src_bytes=log["src_bytes"],
        dst_bytes=log["dst_bytes"],
        num_failed_logins=log["num_failed_logins"],
        serror_rate=log["serror_rate"],
        features={"record_id": log.get("record_id")},
        sim_label=log.get("attack_type") or "normal",  # grading only, never used for detection
    )
    db.add(event)
    db.flush()  # gives the event its id before the detection needs it

    detection = Detection(
        event_id=event.id,
        model_name=result["model_name"],
        model_version=result["model_version"],
        anomaly_score=result["anomaly_score"],
        is_malicious=result["is_malicious"],
        severity=result["severity"],
                shap_values=explain_log(log) if result["is_malicious"] else None,
    )
    db.add(detection)
    if detection.is_malicious:
        assign_to_incident(db, event, detection)
    db.commit()
    return event, detection