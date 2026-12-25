from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_roles
from app.schemas.user import PasswordReset, UserCreate, UserOut, UserUpdate
from app.services import user_service

router = APIRouter(prefix="/users", tags=["users"])
admin_only = require_roles("admin")


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), user: dict = Depends(admin_only)):
    return user_service.list_users(db)


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(data: UserCreate, db: Session = Depends(get_db), user: dict = Depends(admin_only)):
    created = user_service.create_user(db, user["username"], data.username, data.password, data.role)
    if created is None:
        raise HTTPException(status_code=409, detail="Username already exists")
    return created


@router.patch("/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db),
                user: dict = Depends(admin_only)):
    updated, state = user_service.update_user(db, user["username"], user_id, data.role, data.is_active)
    if state == "not_found":
        raise HTTPException(status_code=404, detail="User not found")
    if state == "self":
        raise HTTPException(status_code=409, detail="You can't disable or demote your own account")
    return updated


@router.post("/{user_id}/reset-password")
def reset_password(user_id: int, data: PasswordReset, db: Session = Depends(get_db),
                   user: dict = Depends(admin_only)):
    if user_service.reset_password(db, user["username"], user_id, data.password) == "not_found":
        raise HTTPException(status_code=404, detail="User not found")
    return {"reset": True}


@router.delete("/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), user: dict = Depends(admin_only)):
    state = user_service.delete_user(db, user["username"], user_id)
    if state == "not_found":
        raise HTTPException(status_code=404, detail="User not found")
    if state == "self":
        raise HTTPException(status_code=409, detail="You can't delete your own account")
    if state == "has_history":
        raise HTTPException(status_code=409, detail="This account has decision history. Disable it instead.")
    return {"deleted": True}