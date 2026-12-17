from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class IncidentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    src_ip: str
    severity: str
    status: str
    alert_count: int
    worst_score: float
    first_seen: datetime
    last_seen: datetime
    resolution: str | None = None
    resolution_note: str | None = None
    resolved_by: str | None = None
    resolved_at: datetime | None = None


class IncidentEventOut(BaseModel):
    event_id: int
    timestamp: datetime
    protocol: str
    service: str
    flag: str
    src_bytes: int
    dst_bytes: int
    num_failed_logins: int
    anomaly_score: float
    severity: str


class IncidentDetail(IncidentOut):
    events: list[IncidentEventOut]


class ResolveRequest(BaseModel):
    resolution: Literal["threat_handled", "false_positive", "no_action_needed"]
    note: str | None = Field(default=None, max_length=1000)