from datetime import UTC, date, datetime, time, timedelta
from enum import StrEnum

from sqlalchemy import func, select
from sqlalchemy.orm import InstrumentedAttribute, Session

from app.models.request import (
    RequestCategory,
    RequestPriority,
    RequestStatus,
    ServiceRequest,
)
from app.schemas.dashboard import DailyRequestCount, DashboardStatsResponse
from app.services.dashboard_cache import DashboardStatsCache
from app.services.sla_service import sql_active_overdue_filter, sql_sla_breached_expr


def _grouped_counts(
    db: Session,
    column: InstrumentedAttribute[str],
    enum_cls: type[StrEnum],
) -> dict[str, int]:
    """Count rows grouped by a string enum column and fill missing keys with 0."""
    counts = {member.value: 0 for member in enum_cls}
    rows = db.execute(select(column, func.count()).group_by(column)).all()
    for key, count in rows:
        counts[str(key)] = int(count)
    return counts


def get_dashboard_stats(
    db: Session,
    *,
    cache: DashboardStatsCache | None = None,
) -> DashboardStatsResponse:
    """Compute aggregate dashboard metrics directly in PostgreSQL (with optional Redis cache)."""
    if cache is not None:
        cached = cache.get()
        if cached is not None:
            return cached

    total_requests = int(db.scalar(select(func.count()).select_from(ServiceRequest)) or 0)

    by_status = _grouped_counts(db, ServiceRequest.status, RequestStatus)
    by_priority = _grouped_counts(db, ServiceRequest.priority, RequestPriority)
    by_category = _grouped_counts(db, ServiceRequest.category, RequestCategory)

    avg_seconds = db.scalar(
        select(
            func.avg(
                func.extract(
                    "epoch",
                    ServiceRequest.resolved_at - ServiceRequest.created_at,
                )
            )
        ).where(ServiceRequest.resolved_at.is_not(None))
    )
    avg_resolution_hours = (
        round(float(avg_seconds) / 3600.0, 2) if avg_seconds is not None else None
    )

    today_utc = datetime.now(UTC).date()
    start_day = today_utc - timedelta(days=13)
    start_dt = datetime.combine(start_day, time.min, tzinfo=UTC)

    day_expr = func.date(func.timezone("UTC", ServiceRequest.created_at))
    daily_rows = db.execute(
        select(day_expr.label("day"), func.count())
        .where(ServiceRequest.created_at >= start_dt)
        .group_by(day_expr)
    ).all()

    counts_by_day: dict[date, int] = {row[0]: int(row[1]) for row in daily_rows}
    created_last_14_days = [
        DailyRequestCount(
            date=start_day + timedelta(days=offset),
            count=counts_by_day.get(start_day + timedelta(days=offset), 0),
        )
        for offset in range(14)
    ]

    overdue_requests = int(
        db.scalar(
            select(func.count()).select_from(ServiceRequest).where(sql_active_overdue_filter())
        )
        or 0
    )
    breached_requests = int(
        db.scalar(select(func.count()).select_from(ServiceRequest).where(sql_sla_breached_expr()))
        or 0
    )
    sla_compliance_rate = (
        round(((total_requests - breached_requests) / total_requests) * 100.0, 1)
        if total_requests > 0
        else 100.0
    )

    stats = DashboardStatsResponse(
        total_requests=total_requests,
        by_status=by_status,
        by_priority=by_priority,
        by_category=by_category,
        avg_resolution_hours=avg_resolution_hours,
        overdue_requests=overdue_requests,
        sla_compliance_rate=sla_compliance_rate,
        created_last_14_days=created_last_14_days,
    )
    if cache is not None:
        cache.set(stats)
    return stats
