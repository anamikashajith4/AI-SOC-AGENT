from datetime import datetime

from pydantic import BaseModel


class EventOut(BaseModel):
    event_id: int
    timestamp: datetime
    src_ip: str
    protocol: str
    service: str
    flag: str
    src_bytes: int
    dst_bytes: int
    num_failed_logins: int
    anomaly_score: float
    is_malicious: bool
    severity: str
    sim_label: str | None = None