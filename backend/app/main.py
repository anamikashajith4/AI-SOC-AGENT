import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.controllers import (
    audit_controller,
    auth_controller,
    evaluation_controller,
    event_controller,
    forensics_controller,
    incident_controller,
    response_controller,
    stats_controller,
    stream_controller,
    user_controller,
)
from app.services.stream_service import run_stream


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(run_stream())  # starts when the server starts
    yield
    task.cancel()


app = FastAPI(title="ThreatMind API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_controller.router)
app.include_router(stream_controller.router)
app.include_router(incident_controller.router)
app.include_router(stats_controller.router)
app.include_router(event_controller.router)
app.include_router(user_controller.router)
app.include_router(forensics_controller.router)
app.include_router(response_controller.router)
app.include_router(audit_controller.router)
app.include_router(evaluation_controller.router)


@app.get("/health")
def health():
    return {"status": "ok"}