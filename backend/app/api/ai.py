from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, get_llm_client
from app.core.config import Settings, get_settings
from app.core.rate_limit import SlidingWindowRateLimiter
from app.llm.base import LLMClient
from app.models.user import User
from app.schemas.ai import AISuggestRequest, AISuggestResponse, DeflectRequest, DeflectResponse
from app.services import ai_service, deflection_service

router = APIRouter(prefix="/ai", tags=["ai"])

_initial_settings = get_settings()
ai_suggest_limiter = SlidingWindowRateLimiter(
    max_requests=_initial_settings.ai_suggest_max_requests,
    window_seconds=_initial_settings.ai_suggest_window_seconds,
    redis_url=_initial_settings.redis_url,
)


def enforce_ai_suggest_rate_limit(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """Limit AI suggestion calls per authenticated user."""
    ai_suggest_limiter.check(f"ai_suggest:{current_user.id}")
    return current_user


@router.post("/suggest", response_model=AISuggestResponse)
def suggest_request(
    payload: AISuggestRequest,
    current_user: Annotated[User, Depends(enforce_ai_suggest_rate_limit)],
    llm_client: Annotated[LLMClient, Depends(get_llm_client)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AISuggestResponse:
    """Suggest category, priority, and summary for a draft request."""
    _ = current_user
    return ai_service.suggest_request_fields(
        payload=payload,
        llm_client=llm_client,
        settings=settings,
    )


@router.post("/deflect", response_model=DeflectResponse)
def deflect_request(
    payload: DeflectRequest,
    current_user: Annotated[User, Depends(enforce_ai_suggest_rate_limit)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> DeflectResponse:
    """Search P1 shared knowledge docs before creating a ticket (graceful fallback)."""
    _ = current_user
    return deflection_service.search_kb_deflection(payload=payload, settings=settings)
