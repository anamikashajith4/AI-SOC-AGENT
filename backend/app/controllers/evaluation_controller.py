import json
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException

from app.core.deps import require_roles

router = APIRouter(tags=["evaluation"])

SUMMARY = Path(__file__).resolve().parents[2] / "results" / "evaluation_summary.json"


@router.get("/evaluation")
def evaluation(user: dict = Depends(require_roles("admin"))):
    if not SUMMARY.exists():
        raise HTTPException(status_code=404, detail="Evaluation results not found")
    return json.loads(SUMMARY.read_text(encoding="utf-8"))