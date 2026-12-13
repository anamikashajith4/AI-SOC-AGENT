from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.controllers import auth_controller

app = FastAPI(title="ThreatMind API")

# Lets the React dev server (Vite, port 5173) call this API from the browser.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_controller.router)


@app.get("/health")
def health():
    return {"status": "ok"}