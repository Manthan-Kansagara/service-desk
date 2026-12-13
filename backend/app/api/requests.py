import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.request import RequestCategory, RequestPriority, RequestStatus
from app.models.user import User
from app.schemas.activity import ActivityResponse
from app.schemas.comment import CommentCreate, CommentResponse
from app.schemas.common import PaginatedResponse
from app.schemas.request import RequestCreate, RequestResponse, RequestSort, RequestUpdate
from app.services import activity_service, comment_service, request_service
from app.services.dashboard_cache import DashboardStatsCache

router = APIRouter(prefix="/requests", tags=["requests"])


@router.post("", response_model=RequestResponse, status_code=status.HTTP_201_CREATED)
def create_request(
    payload: RequestCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> RequestResponse:
    """Create a new service request."""
    created = request_service.create_request(
        db,
        payload=payload,
        current_user=current_user,
    )
    DashboardStatsCache.from_settings(settings).invalidate()
    return RequestResponse.from_model(created)


@router.get("", response_model=PaginatedResponse[RequestResponse])
def list_requests(
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    request_status: Annotated[RequestStatus | None, Query(alias="status")] = None,
    priority: RequestPriority | None = None,
    category: RequestCategory | None = None,
    assigned_to: uuid.UUID | None = None,
    unassigned: bool = False,
    overdue: bool = False,
    q: str | None = Query(default=None, max_length=100),
    sort: RequestSort = RequestSort.CREATED_AT_DESC,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> PaginatedResponse[RequestResponse]:
    """List service requests (normal users see only their own; admins see all)."""
    items, total = request_service.list_requests(
        db,
        current_user=current_user,
        status=request_status,
        priority=priority,
        category=category,
        assigned_to=assigned_to,
        unassigned=unassigned,
        overdue=overdue,
        q=q,
        sort=sort,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(
        items=[RequestResponse.from_model(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/export")
def export_requests(
    db: Annotated[Session, Depends(get_db)],
    admin_user: Annotated[User, Depends(require_admin)],
    request_status: Annotated[RequestStatus | None, Query(alias="status")] = None,
    priority: RequestPriority | None = None,
    category: RequestCategory | None = None,
    assigned_to: uuid.UUID | None = None,
    unassigned: bool = False,
    overdue: bool = False,
    q: str | None = Query(default=None, max_length=100),
    sort: RequestSort = RequestSort.CREATED_AT_DESC,
) -> Response:
    """Export filtered requests as formula-safe CSV for administrators."""
    csv_body = request_service.export_requests_csv(
        db,
        current_user=admin_user,
        status=request_status,
        priority=priority,
        category=category,
        assigned_to=assigned_to,
        unassigned=unassigned,
        overdue=overdue,
        q=q,
        sort=sort,
    )
    return Response(
        content=csv_body,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="requests-export.csv"'},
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
    return RequestResponse.from_model(service_request)


@router.patch("/{request_id}", response_model=RequestResponse)
def update_request(
    request_id: uuid.UUID,
    payload: RequestUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> RequestResponse:
    """Update a service request (role-aware fields and status transitions)."""
    updated = request_service.update_request(
        db,
        request_id=request_id,
        payload=payload,
        current_user=current_user,
    )
    DashboardStatsCache.from_settings(settings).invalidate()
    return RequestResponse.from_model(updated)


@router.post(
    "/{request_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_comment(
    request_id: uuid.UUID,
    payload: CommentCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CommentResponse:
    """Post a comment on a service request (owner or admin only)."""
    comment = comment_service.add_comment(
        db,
        request_id=request_id,
        payload=payload,
        current_user=current_user,
    )
    return CommentResponse.from_model(comment)


@router.get("/{request_id}/comments", response_model=PaginatedResponse[CommentResponse])
def list_comments(
    request_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> PaginatedResponse[CommentResponse]:
    """List comments on a service request (owner or admin only)."""
    items, total = comment_service.list_comments(
        db,
        request_id=request_id,
        current_user=current_user,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(
        items=[CommentResponse.from_model(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{request_id}/activity", response_model=PaginatedResponse[ActivityResponse])
def list_activity(
    request_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[User, Depends(get_current_user)],
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> PaginatedResponse[ActivityResponse]:
    """List activity log entries for a service request (owner or admin only)."""
    items, total = activity_service.list_activity(
        db,
        request_id=request_id,
        current_user=current_user,
        limit=limit,
        offset=offset,
    )
    return PaginatedResponse(
        items=[ActivityResponse.from_model(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )
