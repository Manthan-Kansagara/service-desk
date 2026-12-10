import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db.session import get_db
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.user import UserResponse, UserUpdateRequest
from app.services import user_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=PaginatedResponse[UserResponse])
def list_users(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
    role: UserRole | None = None,
    is_active: bool | None = None,
    q: str | None = Query(default=None, max_length=100),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> PaginatedResponse[UserResponse]:
    """List user accounts with filtering and pagination (admin only)."""
    items, total = user_service.list_users(
        db,
        role=role,
        is_active=is_active,
        q=q,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(
        items=[UserResponse.model_validate(user) for user in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.patch("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: uuid.UUID,
    payload: UserUpdateRequest,
    db: Annotated[Session, Depends(get_db)],
    acting_admin: Annotated[User, Depends(require_admin)],
) -> UserResponse:
    """Update a user's role or active status (admin only)."""
    updated = user_service.update_user(
        db,
        target_user_id=user_id,
        payload=payload,
        acting_admin=acting_admin,
    )
    return UserResponse.model_validate(updated)
