from datetime import date

from pydantic import BaseModel


class DailyRequestCount(BaseModel):
    """Number of requests created on a single UTC calendar day."""

    date: date
    count: int


class DashboardStatsResponse(BaseModel):
    """Aggregate operational metrics for the admin dashboard."""

    total_requests: int
    by_status: dict[str, int]
    by_priority: dict[str, int]
    by_category: dict[str, int]
    avg_resolution_hours: float | None
    overdue_requests: int = 0
    sla_compliance_rate: float = 100.0
    created_last_14_days: list[DailyRequestCount]
