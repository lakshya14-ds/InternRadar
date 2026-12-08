"""Internship URL validation and redirection checker."""

import asyncio
from urllib.parse import urlparse, parse_qsl, urlencode, urlunparse


def clean_url(url: str) -> str:
    """Clean a URL by stripping only tracking/marketing query parameters."""
    if not url:
        return ""
    try:
        parsed = urlparse(url)
        tracking_params = {
            "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
            "fbclid", "gclid", "msclkid", "ref", "referrer", "spm", "origin"
        }
        qsl = parse_qsl(parsed.query)
        filtered_qsl = [(k, v) for k, v in qsl if k.lower() not in tracking_params]
        new_query = urlencode(filtered_qsl)
        return urlunparse(parsed._replace(query=new_query, fragment=parsed.fragment))
    except Exception:
        return url


async def validate_job_url(url: str, title: str) -> tuple[bool, str, str, str]:
    """Check legacy insertion against the same reviewed feeds and application rules."""
    from app.connectors.public_boards import POSTING_HOSTS, fetch_board, load_boards, normalize, posting_route
    from app.utils.posting_verification import normalized, verify
    from app.utils.public_http import RequestFailed, approved_url, get
    from datetime import UTC, datetime

    def check() -> str | None:
        for board in load_boards():
            if board.provider == "first-party":
                continue  # legacy insertion covers ATS feeds only
            if not approved_url(url, POSTING_HOSTS[board.provider]):
                continue
            parts = urlparse(url).path.rstrip("/").split("/")
            id_index = 3 if board.provider == "greenhouse" else 2
            if len(parts) <= id_index:
                continue
            posting_id = parts[id_index]
            if not posting_route(board.provider, board.board, posting_id, url):
                continue
            try:
                raw = fetch_board(board, get).get(posting_id)
                if raw is None:
                    return None
                posting, _ = normalize(board, posting_id, raw)
                if posting is None or normalized(posting.title) != normalized(title):
                    return None
                if url not in {posting.detail_url, posting.application_url}:
                    return None
                result = verify(board, posting, get)
                deadline = result.deadline or posting.deadline
                if result.outcome == "verified" and (deadline is None or deadline > datetime.now(UTC)):
                    return result.final_url
            except (RequestFailed, ValueError, AttributeError, TypeError):
                return None
        return None

    final = await asyncio.to_thread(check)
    return (True, url, url, final) if final else (False, url, url, url)
