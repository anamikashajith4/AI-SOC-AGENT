from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import AuditLog, ForensicReport, Incident
from app.services import llm_writer
from app.services.audit_service import log_audit


def calls_today(db: Session) -> int:
    start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    return db.scalar(
        select(func.count(AuditLog.id)).where(
            AuditLog.event_type == "llm_call", AuditLog.timestamp >= start
        )
    ) or 0


def explain(db: Session, incident_id: int, username: str):
    """Returns (report, state): not_found, no_report, cached, quota or done.
    Raises LLMError if the provider fails."""
    incident = db.get(Incident, incident_id)
    if incident is None:
        return None, "not_found"
    report = db.scalar(select(ForensicReport).where(ForensicReport.incident_id == incident_id))
    if report is None:
        return None, "no_report"
    if report.ai_explanation:
        return report, "cached"  # reuse the saved text: no tokens spent
    if calls_today(db) >= settings.LLM_DAILY_LIMIT:
        return report, "quota"

    # Count the attempt before calling, so failed calls also count toward the daily cap
    log_audit(db, username, "llm_call", "incident", incident_id, {"model": settings.LLM_MODEL})
    db.commit()

    result = llm_writer.write_explanation(incident, report)  # may raise LLMError

    report.ai_explanation = result["explanation"]
    report.ai_next_steps = result["next_steps"]
    report.ai_model = result["model"]
    report.ai_generated_at = datetime.now(timezone.utc)
    report.ai_requested_by = username
    log_audit(db, username, "ai_explanation_saved", "incident", incident_id, {"model": result["model"]})
    db.commit()
    db.refresh(report)
    return report, "done"