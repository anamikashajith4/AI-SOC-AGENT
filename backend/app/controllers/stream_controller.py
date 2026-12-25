from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import decode_access_token
from app.models import User
from app.services.stream_service import manager

router = APIRouter(tags=["stream"])


def _active(username: str) -> bool:
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == username))
        return bool(user and user.is_active)


@router.websocket("/ws/events")
async def events_socket(ws: WebSocket, token: str | None = None):
    payload = decode_access_token(token) if token else None
    if payload is None or not _active(payload["sub"]):
        await ws.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await manager.connect(ws)
    try:
        while True:
            await ws.receive_text()  # keeps the connection open
    except WebSocketDisconnect:
        manager.disconnect(ws)