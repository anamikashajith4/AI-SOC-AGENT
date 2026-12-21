from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ActionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    incident_id: int
    action_type: str
    target: str
    reason: str
    status: str
    requires_approval: bool
    proposed_by: str
    created_at: datetime
    executed_at: datetime | None
    rolled_back_at: datetime | None


class DecisionNote(BaseModel):
    note: str | None = Field(default=None, max_length=500)