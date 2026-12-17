from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.core.security import decode_access_token
from app.services.stream_service import manager

router = APIRouter(tags=["stream"])


@router.websocket("/ws/events")
async def events_socket(ws: WebSocket, token: str | None = None):
    # Reject the connection before accepting it if the token is missing, fake or expired
    if token is None or decode_access_token(token) is None:
        await ws.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await manager.connect(ws)
    try:
        while True:
            await ws.receive_text()  # keeps the connection open
    except WebSocketDisconnect:
        manager.disconnect(ws)