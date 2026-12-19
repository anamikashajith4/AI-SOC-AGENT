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