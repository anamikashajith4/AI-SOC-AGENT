from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Detection, Event, ForensicReport, Incident, IncidentEvent
from app.services.audit_service import log_audit
from app.services.forensics_rules import analyze

WRITER = "template"


def _load(db: Session, incident_id: int):
    rows = db.execute(
        select(Event, Detection)
        .join(IncidentEvent, IncidentEvent.event_id == Event.id)
        .join(Detection, Detection.event_id == Event.id)
        .where(IncidentEvent.incident_id == incident_id)
        .order_by(Event.id)
    ).all()
    events, shap_lists = [], []
    for e, d in rows:
        # sim_label is deliberately NOT passed on: it is the hidden answer
        events.append({
            "event_id": e.id, "protocol": e.protocol, "service": e.service, "flag": e.flag,
            "src_bytes": e.src_bytes, "dst_bytes": e.dst_bytes,
            "num_failed_logins": e.num_failed_logins, "serror_rate": e.serror_rate,
            "anomaly_score": d.anomaly_score,
        })
        if d.shap_values and d.shap_values.get("features"):
            shap_lists.append(d.shap_values["features"])
    return events, shap_lists


def _top_features(shap_lists: list, k: int = 3) -> list[dict]:
    values, examples = defaultdict(list), {}
    for items in shap_lists:
        for it in items:
            values[it["feature"]].append(it["shap"])
            examples.setdefault(it["feature"], it["value"])
    ranked = sorted(((f, sum(v) / len(v)) for f, v in values.items()), key=lambda p: -abs(p[1]))[:k]
    return [{"feature": f, "mean_shap": round(m, 4), "example_value": examples[f]} for f, m in ranked]


def _uncertainty(a: dict, shap_count: int) -> str:
    notes = []
    if a["key"] == "unclassified":
        notes.append("No known attack pattern matched.")
    if a["event_count"] < 3:
        notes.append(f"Only {a['event_count']} event(s) support this assessment.")
    if a["support"] < 0.6 and a["key"] != "unclassified":
        notes.append("Fewer than 60% of the events agree with this attack type.")
    if shap_count == 0:
        notes.append("No SHAP explanations were stored for these events.")
    notes.append("The confidence value is the share of events that agree, not a calibrated probability.")
    notes.append("Automated assessment built from the evidence; an analyst should verify it.")
    return " ".join(notes)


def investigate_incident(db: Session, incident_id: int) -> ForensicReport | None:
    incident = db.get(Incident, incident_id)
    if incident is None:
        return None
    events, shap_lists = _load(db, incident_id)
    if not events:
        return None

    a = analyze(events)
    summary = (
        f"{a['name']} suspected from {incident.src_ip}. {a['story']} "
        f"{a['event_count']} related alert(s); worst anomaly score {incident.worst_score}."
    )

    report = db.scalar(select(ForensicReport).where(ForensicReport.incident_id == incident_id))
    if report is None:
        report = ForensicReport(incident_id=incident_id)
        db.add(report)
    report.attack_type = a["key"]
    report.mitre_techniques = a["mitre"]
    report.severity = incident.severity
    report.confidence = a["support"]
    report.summary = summary
    report.evidence = a["evidence"]
    report.top_features = _top_features(shap_lists)
    report.recommended_actions = a["actions"]
    report.uncertainty_notes = _uncertainty(a, len(shap_lists))
    report.writer = WRITER
    report.ai_explanation = None
    report.ai_next_steps = None
    report.ai_model = None
    report.ai_generated_at = None
    report.ai_requested_by = None

    if incident.status == "new":
        incident.status = "investigating"
    log_audit(db, "forensics_agent", "report_generated", "incident", incident_id,
              {"attack_type": a["key"], "support": a["support"], "events": a["event_count"]})
    db.commit()
    db.refresh(report)
    return report


def get_report(db: Session, incident_id: int) -> ForensicReport | None:
    return db.scalar(select(ForensicReport).where(ForensicReport.incident_id == incident_id))

def list_reports(db: Session, limit: int = 50) -> list[dict]:
    rows = db.execute(
        select(ForensicReport, Incident)
        .join(Incident, Incident.id == ForensicReport.incident_id)
        .order_by(ForensicReport.created_at.desc())
        .limit(min(limit, 200))
    ).all()
    return [
        {
            "id": r.id,
            "incident_id": r.incident_id,
            "incident_title": i.title,
            "src_ip": i.src_ip,
            "attack_type": r.attack_type,
            "severity": r.severity,
            "confidence": r.confidence,
            "summary": r.summary,
            "top_features": r.top_features,
            "writer": r.writer,
            "created_at": r.created_at,
        }
        for r, i in rows
    ]