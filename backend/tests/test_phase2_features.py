import csv
import io
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from redis.exceptions import RedisError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.core.observability import LangfuseRecorder, build_tracing_recorder
from app.core.rate_limit import SlidingWindowRateLimiter
from app.llm.base import LLMResult, LLMUnavailableError, Message
from app.llm.traced import TracedLLMClient
from app.models.comment import Comment
from app.models.request import (
    RequestCategory,
    RequestPriority,
    RequestStatus,
    ServiceRequest,
)
from app.models.user import User
from app.schemas.ai import DeflectRequest
from app.services.dashboard_cache import DashboardStatsCache
from app.services.dashboard_service import get_dashboard_stats
from app.services.deflection_service import search_kb_deflection
from app.services.request_service import sanitize_csv_cell
from app.services.sla_service import compute_due_at, compute_is_overdue


class _FakeLLM:
    def __init__(self, *, fail: bool = False) -> None:
        self._fail = fail

    def generate(
        self,
        *,
        system: str,
        messages: list[Message],
        response_schema: type[Any] | None = None,
        timeout_s: float = 30,
    ) -> LLMResult:
        _ = (system, messages, response_schema, timeout_s)
        if self._fail:
            raise LLMUnavailableError("upstream timeout")
        return LLMResult(
            content='{"category":"network","priority":"high","summary":"VPN fail"}',
            model="gpt-oss-20b-test",
            input_tokens=30,
            output_tokens=15,
            latency_ms=42.5,
        )


class _FakeRedisPipeline:
    def __init__(self, store: "_FakeRedis") -> None:
        self._store = store
        self._ops: list[tuple[str, tuple[Any, ...]]] = []

    def zremrangebyscore(self, key: str, min_s: float, max_s: float) -> "_FakeRedisPipeline":
        self._ops.append(("zremrangebyscore", (key, min_s, max_s)))
        return self

    def zcard(self, key: str) -> "_FakeRedisPipeline":
        self._ops.append(("zcard", (key,)))
        return self

    def zadd(self, key: str, mapping: dict[str, float]) -> "_FakeRedisPipeline":
        self._ops.append(("zadd", (key, mapping)))
        return self

    def expire(self, key: str, seconds: int) -> "_FakeRedisPipeline":
        self._ops.append(("expire", (key, seconds)))
        return self

    def execute(self) -> list[Any]:
        if self._store.fail_error is not None:
            raise self._store.fail_error
        out: list[Any] = []
        for op, args in self._ops:
            if op == "zremrangebyscore":
                key, min_s, max_s = args
                zset = self._store.zsets.setdefault(key, {})
                for m in [k for k, v in zset.items() if min_s <= v <= max_s]:
                    del zset[m]
                out.append(0)
            elif op == "zcard":
                (key,) = args
                out.append(len(self._store.zsets.get(key, {})))
            elif op == "zadd":
                key, mapping = args
                self._store.zsets.setdefault(key, {}).update(
                    {k: float(v) for k, v in mapping.items()}
                )
                out.append(len(mapping))
            elif op == "expire":
                out.append(True)
        self._ops.clear()
        return out


class _FakeRedis:
    def __init__(self, *, fail_error: Exception | None = None) -> None:
        self.fail_error = fail_error
        self.kv: dict[str, str] = {}
        self.zsets: dict[str, dict[str, float]] = {}

    def pipeline(self) -> _FakeRedisPipeline:
        return _FakeRedisPipeline(self)

    def get(self, key: str) -> str | None:
        if self.fail_error is not None:
            raise self.fail_error
        return self.kv.get(key)

    def setex(self, key: str, ttl: int, value: str) -> bool:
        _ = ttl
        if self.fail_error is not None:
            raise self.fail_error
        self.kv[key] = value
        return True

    def delete(self, key: str) -> int:
        if self.fail_error is not None:
            raise self.fail_error
        return 1 if self.kv.pop(key, None) is not None else 0


class _FakeLangfuse:
    def __init__(self) -> None:
        self.observations: list[dict[str, Any]] = []

    @contextmanager
    def start_as_current_observation(self, **kwargs: Any):
        self.observations.append(kwargs)
        yield self


def test_sla_calculation_overdue_filter_and_dashboard_rate(
    client: TestClient,
    db_session: Session,
    regular_user: User,
    user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    now = datetime.now(UTC)
    created_urgent = now - timedelta(hours=6)  # SLA=4h -> overdue
    assert compute_due_at(RequestPriority.URGENT, created_urgent) == created_urgent + timedelta(
        hours=4
    )
    assert compute_is_overdue(RequestPriority.URGENT, RequestStatus.OPEN, created_urgent, now=now)
    assert not compute_is_overdue(
        RequestPriority.URGENT, RequestStatus.RESOLVED, created_urgent, now=now
    )

    overdue_req = ServiceRequest(
        title="Urgent mail outage",
        description="Cannot send SMTP mail.",
        category=RequestCategory.NETWORK.value,
        priority=RequestPriority.URGENT.value,
        status=RequestStatus.OPEN.value,
        created_by=regular_user.id,
        created_at=created_urgent,
        updated_at=created_urgent,
    )
    ontime_req = ServiceRequest(
        title="New monitor request",
        description="Requesting USB-C cable.",
        category=RequestCategory.HARDWARE.value,
        priority=RequestPriority.LOW.value,
        status=RequestStatus.OPEN.value,
        created_by=regular_user.id,
        created_at=now - timedelta(hours=1),
        updated_at=now - timedelta(hours=1),
    )
    db_session.add_all([overdue_req, ontime_req])
    db_session.commit()

    filtered = client.get(
        "/api/v1/requests?overdue=true",
        headers=user_auth_headers,
    )
    assert filtered.status_code == 200
    body = filtered.json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == str(overdue_req.id)
    assert body["items"][0]["is_overdue"] is True
    assert body["items"][0]["due_at"] is not None

    stats_resp = client.get("/api/v1/dashboard/stats", headers=admin_auth_headers)
    assert stats_resp.status_code == 200
    stats = stats_resp.json()
    assert stats["overdue_requests"] == 1
    assert stats["sla_compliance_rate"] == 50.0


def test_deflection_endpoint_returns_citations_and_graceful_fallback(
    client: TestClient,
    user_auth_headers: dict[str, str],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    unauth = client.post(
        "/api/v1/ai/deflect",
        json={"title": "VPN issue", "description": "VPN error ERR-5042 when connecting"},
    )
    assert unauth.status_code == 401

    def ok_handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/v1/knowledge/search"
        return httpx.Response(
            200,
            json={
                "abstained": False,
                "answer": "Reset the VPN profile under Settings [1].",
                "citations": [
                    {
                        "index": 1,
                        "document_title": "incident_runbook.md",
                        "page_number": 2,
                        "snippet": "ERR-5042: Reset VPN token in Preferences.",
                        "score": 0.91,
                    }
                ],
            },
        )

    settings = Settings(
        app_env="test",
        rag_base_url="https://rag.example.com",
        rag_service_token="svc-token",
        rag_timeout_seconds=3.5,
    )
    res_ok = search_kb_deflection(
        payload=DeflectRequest(title="VPN error", description="Getting ERR-5042 on login"),
        settings=settings,
        transport=httpx.MockTransport(ok_handler),
    )
    assert res_ok.deflected is True
    assert res_ok.rag_available is True
    assert len(res_ok.citations) == 1
    assert res_ok.citations[0].document_title == "incident_runbook.md"

    def timeout_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("RAG sleeping", request=request)

    res_timeout = search_kb_deflection(
        payload=DeflectRequest(title="VPN error", description="Getting ERR-5042 on login"),
        settings=settings,
        transport=httpx.MockTransport(timeout_handler),
    )
    assert res_timeout.deflected is False
    assert res_timeout.rag_available is False
    assert res_timeout.citations == []

    monkeypatch.setattr(
        "app.services.deflection_service.search_kb_deflection",
        lambda *, payload, settings: res_ok,
    )
    api_resp = client.post(
        "/api/v1/ai/deflect",
        headers=user_auth_headers,
        json={"title": "VPN error", "description": "Getting ERR-5042 on login"},
    )
    assert api_resp.status_code == 200
    assert api_resp.json()["deflected"] is True


def test_redis_rate_limiter_dashboard_cache_and_langfuse_tracer(db_session: Session) -> None:
    fake_redis = _FakeRedis()
    limiter = SlidingWindowRateLimiter(
        max_requests=2,
        window_seconds=60,
        wall_clock=lambda: 1700000000.0,
        redis_client=fake_redis,
    )
    limiter.check("u1")
    limiter.check("u1")
    with pytest.raises(AppError) as exc:
        limiter.check("u1")
    assert exc.value.status_code == 429

    fake_redis.fail_error = RedisError("connection lost")
    limiter.check("u2")
    limiter.check("u2")
    with pytest.raises(AppError) as exc2:
        limiter.check("u2")
    assert exc2.value.status_code == 429

    cache_redis = _FakeRedis()
    cache = DashboardStatsCache(redis_client=cache_redis, ttl_seconds=30)
    first = get_dashboard_stats(db_session, cache=cache)
    assert "sd:dashboard:stats" in cache_redis.kv
    cached_hit = cache.get()
    assert cached_hit is not None
    assert cached_hit.total_requests == first.total_requests
    cache.invalidate()
    assert cache.get() is None

    fake_lf = _FakeLangfuse()
    traced = TracedLLMClient(
        _FakeLLM(),
        tracer=LangfuseRecorder(client=fake_lf),
        fallback_model_name="gpt-oss-20b-test",
    )
    traced.generate(
        system="SECRET_SYSTEM_PROMPT",
        messages=[Message(role="user", content="PRIVATE_USER_TICKET")],
    )
    assert len(fake_lf.observations) == 1
    assert "PRIVATE_USER_TICKET" not in str(fake_lf.observations[0])
    assert build_tracing_recorder(Settings(app_env="test", langfuse_enabled=False)).enabled is False


def test_csv_export_sanitizes_formulas_enforces_admin_and_omits_internal_notes(
    client: TestClient,
    db_session: Session,
    regular_user: User,
    admin_user: User,
    user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    assert sanitize_csv_cell("=CMD|' /C calc'!A0") == "'=CMD|' /C calc'!A0"
    assert sanitize_csv_cell("+1+1") == "'+1+1"
    assert sanitize_csv_cell("-2+3") == "'-2+3"
    assert sanitize_csv_cell("@SUM(A1:A2)") == "'@SUM(A1:A2)"

    malicious_req = ServiceRequest(
        title='=HYPERLINK("http://evil","Click")',
        description="Normal ticket description.",
        category=RequestCategory.OTHER.value,
        priority=RequestPriority.MEDIUM.value,
        status=RequestStatus.OPEN.value,
        created_by=regular_user.id,
    )
    db_session.add(malicious_req)
    db_session.flush()
    db_session.add(
        Comment(
            request_id=malicious_req.id,
            author_id=admin_user.id,
            body="INTERNAL_ADMIN_ONLY_SECRET_NOTE",
            is_internal=True,
        )
    )
    db_session.commit()

    forbidden = client.get("/api/v1/requests/export", headers=user_auth_headers)
    assert forbidden.status_code == 403

    export_resp = client.get("/api/v1/requests/export", headers=admin_auth_headers)
    assert export_resp.status_code == 200
    assert export_resp.headers["content-type"].startswith("text/csv")
    text_body = export_resp.text
    assert "INTERNAL_ADMIN_ONLY_SECRET_NOTE" not in text_body

    rows = list(csv.reader(io.StringIO(text_body)))
    assert rows[0] == [
        "id",
        "title",
        "category",
        "priority",
        "status",
        "is_overdue",
        "due_at",
        "created_at",
        "resolved_at",
    ]
    assert rows[1][1].startswith("'=")
