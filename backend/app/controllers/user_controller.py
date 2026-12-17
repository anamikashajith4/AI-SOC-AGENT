from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_roles
from app.schemas.user import UserCreate, UserOut
from app.services import user_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), user: dict = Depends(require_roles("admin"))):
    return user_service.list_users(db)


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(data: UserCreate, db: Session = Depends(get_db),
                user: dict = Depends(require_roles("admin"))):
    created = user_service.create_user(db, user["username"], data.username, data.password, data.role)
    if created is None:
        raise HTTPException(status_code=409, detail="Username already exists")
    return created