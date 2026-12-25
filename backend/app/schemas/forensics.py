from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    incident_id: int
    attack_type: str
    mitre_techniques: list
    severity: str
    confidence: float
    summary: str
    evidence: list
    top_features: list
    recommended_actions: list
    uncertainty_notes: str | None
    writer: str
    created_at: datetime
    ai_explanation: str | None = None
    ai_next_steps: list | None = None
    ai_model: str | None = None
    ai_generated_at: datetime | None = None
    ai_requested_by: str | None = None


class ReportListOut(BaseModel):
    id: int
    incident_id: int
    incident_title: str
    src_ip: str
    attack_type: str
    severity: str
    confidence: float
    summary: str
    top_features: list
    writer: str
    created_at: datetime