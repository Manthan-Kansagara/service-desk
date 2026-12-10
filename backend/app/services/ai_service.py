from functools import lru_cache
from pathlib import Path

from app.core.config import Settings
from app.core.errors import AppError
from app.llm.base import LLMClient, LLMUnavailableError, Message
from app.schemas.ai import AISuggestRequest, AISuggestResponse

PROMPT_PATH = Path(__file__).resolve().parent.parent / "llm" / "prompts" / "suggest_request.md"


@lru_cache
def load_suggest_prompt() -> str:
    """Load the versioned AI suggestion system prompt from disk."""
    return PROMPT_PATH.read_text(encoding="utf-8").strip()


def _sanitize_untrusted_text(value: str) -> str:
    # Neutralize closing tag so untrusted user input cannot break out of delimiters.
    return value.replace("</user_request>", "&lt;/user_request&gt;")


def suggest_request_fields(
    *,
    payload: AISuggestRequest,
    llm_client: LLMClient,
    settings: Settings,
) -> AISuggestResponse:
    """Generate editable category, priority, and summary suggestions via LLMClient."""
    system_prompt = load_suggest_prompt()
    safe_title = _sanitize_untrusted_text(payload.title)
    safe_description = _sanitize_untrusted_text(payload.description)
    user_message = (
        f"<user_request>\nTitle: {safe_title}\nDescription: {safe_description}\n</user_request>"
    )

    try:
        result = llm_client.generate(
            system=system_prompt,
            messages=[Message(role="user", content=user_message)],
            response_schema=AISuggestResponse,
            timeout_s=settings.llm_timeout_seconds,
        )
    except LLMUnavailableError as exc:
        raise AppError(
            status_code=503,
            code="AI_UNAVAILABLE",
            message="Suggestion unavailable, please fill in manually.",
        ) from exc

    if not isinstance(result.parsed, AISuggestResponse):
        raise AppError(
            status_code=503,
            code="AI_UNAVAILABLE",
            message="Suggestion unavailable, please fill in manually.",
        )

    return result.parsed
