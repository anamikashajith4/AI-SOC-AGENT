from sqlalchemy.orm import Session

from app.models import AuditLog


def log_audit(db: Session, actor: str, event_type: str, entity_type: str,
              entity_id: int | None = None, details: dict | None = None) -> AuditLog:
    """Add one row to the audit log. The caller commits, so the log entry and
    the change it describes are saved together or not at all."""
    entry = AuditLog(
        actor=actor,
        event_type=event_type,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details or {},
    )
    db.add(entry)
    return entry
