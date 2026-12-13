import httpx

from app.core.config import Settings
from app.core.logging import get_logger
from app.schemas.ai import DeflectionCitation, DeflectRequest, DeflectResponse

logger = get_logger("app.deflection")


def search_kb_deflection(
    *,
    payload: DeflectRequest,
    settings: Settings,
    transport: httpx.BaseTransport | None = None,
) -> DeflectResponse:
    """Query P1 shared KB with a strict short timeout and safe empty fallback."""
    base_url = settings.rag_base_url.strip().rstrip("/")
    token = settings.rag_service_token.strip()
    if not base_url or not token:
        return DeflectResponse(deflected=False, answer=None, citations=[], rag_available=False)

    query = f"{payload.title.strip()}\n{payload.description.strip()}".strip()
    headers = {"Authorization": f"Bearer {token}"}
    body = {"query": query, "top_k": 3, "include_answer": True}

    try:
        with httpx.Client(
            timeout=settings.rag_timeout_seconds,
            transport=transport,
        ) as client:
            resp = client.post(
                f"{base_url}/api/v1/knowledge/search",
                headers=headers,
                json=body,
            )
    except httpx.HTTPError as exc:
        logger.warning("rag_deflection_unavailable err=%s", type(exc).__name__)
        return DeflectResponse(deflected=False, answer=None, citations=[], rag_available=False)

    if resp.status_code != 200:
        logger.warning("rag_deflection_http_status status=%s", resp.status_code)
        return DeflectResponse(deflected=False, answer=None, citations=[], rag_available=False)

    try:
        data = resp.json()
    except ValueError:
        return DeflectResponse(deflected=False, answer=None, citations=[], rag_available=False)

    abstained = bool(data.get("abstained", True))
    raw_answer = data.get("answer")
    raw_citations = data.get("citations") or []

    citations: list[DeflectionCitation] = []
    if isinstance(raw_citations, list):
        for item in raw_citations[:3]:
            if not isinstance(item, dict):
                continue
            citations.append(
                DeflectionCitation(
                    document_title=str(item.get("document_title", "Knowledge Doc")),
                    page_number=(
                        int(item["page_number"])
                        if isinstance(item.get("page_number"), int)
                        else None
                    ),
                    snippet=str(item.get("snippet", ""))[:280],
                    score=float(item.get("score", 0.0)),
                )
            )

    answer_text = raw_answer.strip() if isinstance(raw_answer, str) and raw_answer.strip() else None
    deflected = (not abstained) and (answer_text is not None) and len(citations) > 0
    return DeflectResponse(
        deflected=deflected,
        answer=answer_text if deflected else None,
        citations=citations if deflected else [],
        rag_available=True,
    )
