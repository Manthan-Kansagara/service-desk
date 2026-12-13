from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.user import User
from app.schemas.dashboard import DashboardStatsResponse
from app.services import dashboard_service
from app.services.dashboard_cache import DashboardStatsCache

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats", response_model=DashboardStatsResponse)
def read_dashboard_stats(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[User, Depends(require_admin)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> DashboardStatsResponse:
    """Return aggregate service desk metrics for administrators."""
    return dashboard_service.get_dashboard_stats(
        db,
        cache=DashboardStatsCache.from_settings(settings),
    )
