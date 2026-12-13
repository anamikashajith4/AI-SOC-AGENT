from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(primary_key=True)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
    source_name: Mapped[str] = mapped_column(String(50), default="nsl-kdd-sim")
    src_ip: Mapped[str] = mapped_column(String(45), index=True)
    protocol: Mapped[str] = mapped_column(String(20))
    service: Mapped[str] = mapped_column(String(30))
    flag: Mapped[str] = mapped_column(String(10))
    src_bytes: Mapped[int] = mapped_column(Integer, default=0)
    dst_bytes: Mapped[int] = mapped_column(Integer, default=0)
    num_failed_logins: Mapped[int] = mapped_column(Integer, default=0)
    serror_rate: Mapped[float] = mapped_column(Float, default=0.0)
    features: Mapped[dict] = mapped_column(JSON, default=dict)  # remaining NSL-KDD features
    sim_label: Mapped[str | None] = mapped_column(String(30), nullable=True)  # grading only

    detections: Mapped[list["Detection"]] = relationship(back_populates="event")


class Detection(Base):
    __tablename__ = "detections"

    id: Mapped[int] = mapped_column(primary_key=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"), index=True)
    model_name: Mapped[str] = mapped_column(String(50))  # e.g. "isolation_forest"
    model_version: Mapped[str] = mapped_column(String(30))
    anomaly_score: Mapped[float] = mapped_column(Float)
    is_malicious: Mapped[bool] = mapped_column(Boolean)
    severity: Mapped[str] = mapped_column(String(10))  # low / medium / high / critical
    shap_values: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    event: Mapped["Event"] = relationship(back_populates="detections")