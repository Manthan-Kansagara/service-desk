import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.request import RequestCreate, RequestResponse
from app.services import request_service

router = APIRouter(prefix="/requests", tags=["requests"])


@router.post("", response_model=RequestResponse, status_code=status.HTTP_201_CREATED)
def create_request(
    payload: RequestCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> RequestResponse:
    """Create a new service request."""
    created = request_service.create_request(
        db,
        payload=payload,
        current_user=current_user,
    )
    return RequestResponse.model_validate(created)


@router.get("", response_model=PaginatedResponse[RequestResponse])
def list_requests(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> PaginatedResponse[RequestResponse]:
    """List service requests (normal users see only their own; admins see all)."""
    items, total = request_service.list_requests(
        db,
        current_user=current_user,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(
        items=[RequestResponse.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{request_id}", response_model=RequestResponse)
def get_request(
    request_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> RequestResponse:
    """Fetch a single service request by ID."""
    service_request = request_service.get_request_for_user(
        db,
        request_id=request_id,
        current_user=current_user,
    )
    return RequestResponse.model_validate(service_request)
