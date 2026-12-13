import asyncio
import random
import sys
from pathlib import Path

from fastapi import WebSocket

# v1 simulator lives directly in backend/, so make it importable
sys.path.append(str(Path(__file__).resolve().parents[2]))
from log_simulator import generate_log_entry  # noqa: E402

from app.core.database import SessionLocal  # noqa: E402
from app.services.event_service import process_log  # noqa: E402


class ConnectionManager:
    def __init__(self) -> None:
        self.clients: list[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.clients.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.clients:
            self.clients.remove(ws)

    async def broadcast(self, message: dict) -> None:
        for ws in list(self.clients):
            try:
                await ws.send_json(message)
            except Exception:
                self.disconnect(ws)


manager = ConnectionManager()


def _process_one() -> dict:
    """Blocking work (model + database), run in a thread so the server stays responsive."""
    with SessionLocal() as db:
        event, det = process_log(db, generate_log_entry())
        return {
            "event_id": event.id,
            "timestamp": event.timestamp.isoformat(),
            "src_ip": event.src_ip,
            "protocol": event.protocol,
            "service": event.service,
            "flag": event.flag,
            "src_bytes": event.src_bytes,
            "dst_bytes": event.dst_bytes,
            "num_failed_logins": event.num_failed_logins,
            "anomaly_score": det.anomaly_score,
            "is_malicious": det.is_malicious,
            "severity": det.severity,
            "sim_label": event.sim_label,
        }


async def run_stream() -> None:
    while True:
        message = await asyncio.to_thread(_process_one)
        await manager.broadcast(message)
        await asyncio.sleep(random.uniform(0.5, 2))