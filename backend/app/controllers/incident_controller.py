from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.schemas.incident import IncidentDetail, IncidentOut, ResolveRequest
from app.services import incident_service

router = APIRouter(prefix="/incidents", tags=["incidents"])


@router.get("", response_model=list[IncidentOut])
def list_incidents(status: str | None = None, severity: str | None = None,
                   limit: int = 50, db: Session = Depends(get_db),
                   user: dict = Depends(get_current_user)):
    return incident_service.list_incidents(db, status, severity, limit)


@router.get("/{incident_id}", response_model=IncidentDetail)
def get_incident(incident_id: int, db: Session = Depends(get_db),
                 user: dict = Depends(get_current_user)):
    result = incident_service.get_incident_detail(db, incident_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    incident, events = result
    return IncidentDetail(**IncidentOut.model_validate(incident).model_dump(), events=events)

@router.post("/{incident_id}/resolve", response_model=IncidentOut)
def resolve(incident_id: int, data: ResolveRequest, db: Session = Depends(get_db),
            user: dict = Depends(require_roles("analyst", "admin"))):
    incident = incident_service.resolve_incident(
        db, incident_id, user["username"], data.resolution, data.note
    )
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found")
    return incident