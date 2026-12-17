from datetime import datetime

from sqlalchemy import JSON, DateTime, Float, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class ForensicReport(Base):
    __tablename__ = "forensic_reports"

    id: Mapped[int] = mapped_column(primary_key=True)
    incident_id: Mapped[int] = mapped_column(ForeignKey("incidents.id"), unique=True)
    attack_type: Mapped[str] = mapped_column(String(50))
    mitre_techniques: Mapped[list] = mapped_column(JSON, default=list)
    severity: Mapped[str] = mapped_column(String(10))
    confidence: Mapped[float] = mapped_column(Float)
    summary: Mapped[str] = mapped_column(Text)
    evidence: Mapped[list] = mapped_column(JSON, default=list)  # items cite event ids
    top_features: Mapped[list] = mapped_column(JSON, default=list)  # from SHAP
    recommended_actions: Mapped[list] = mapped_column(JSON, default=list)
    uncertainty_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    writer: Mapped[str] = mapped_column(String(20), default="template")  # template or llm
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )