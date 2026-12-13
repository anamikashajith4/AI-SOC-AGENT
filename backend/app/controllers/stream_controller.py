from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.services.stream_service import manager

router = APIRouter(tags=["stream"])


@router.websocket("/ws/events")
async def events_socket(ws: WebSocket):
    await manager.connect(ws)
    try:
        while True:
            await ws.receive_text()  # keeps the connection open
    except WebSocketDisconnect:
        manager.disconnect(ws)
        