"""Discover employer postings through the We Work Remotely public RSS feed.

The feed is a discovery aid, never a publication authority. Items resolve to
listings only through a reviewed employer board's exact verified posting; the
employer ATS record stays authoritative and keeps its identity. An item whose
employer link cannot be verified is excluded from the verified results, and a
failed or truncated feed leaves every existing listing untouched.
"""

import re
import xml.etree.ElementTree as ET
from collections import Counter
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urlsplit

from bs4 import BeautifulSoup

from app.connectors.public_boards import (
    AMBIGUOUS_TITLE, INTERN_TITLE, POSTING_HOSTS, WWR_FEED_URL, Board,
    posting_route, text_field,
)
from app.utils.public_http import RequestFailed, approved_url

WWR_HOSTS = POSTING_HOSTS["weworkremotely"]
WWR_CONTENT_TYPES = frozenset({"application/rss+xml", "application/xml", "text/xml"})
MAX_ITEMS = 300
MAX_LISTING_PAGES = 10
BROWSE_URL = "https://weworkremotely.com/"
TEST_POSTING = re.compile(
    r"\btest(ing)?\s+(post|posting|job|listing)|[\[\(]\s*test\s*[\]\)]|"
    r"sample\s+(post|posting|job|listing)|lorem ipsum|asdf",
    re.I,
)
FULLTIME_MARKERS = re.compile(
    r"\bfull[- ]time\b|\bcontract(or)?\b|\bsenior\b|\bstaff\b|\bprincipal\b|\bdirector\b",
    re.I,
)


@dataclass(frozen=True)
class WwrItem:
    slug: str
    title: str
    link: str
    snippet: str | None


@dataclass
class WwrResult:
    """Attribution updates plus health counters for one RSS refresh."""

    attributions: dict[str, str] = field(default_factory=dict)
    fetched: int = 0
    candidates: int = 0
    accepted: int = 0
    rejections: Counter[str] = field(default_factory=Counter)
    error: str | None = None


def listing_slug(url: str) -> str | None:
    """Return the listing slug of an exact We Work Remotely posting URL."""
    if not isinstance(url, str) or not approved_url(url, WWR_HOSTS):
        return None
    segments = urlsplit(url).path.rstrip("/").split("/")[1:]
    if len(segments) == 2 and segments[0] == "remote-jobs" and segments[1]:
        return segments[1]
    return None


def parse_feed(body: bytes) -> list[WwrItem]:
    """Parse the RSS body with external entities disabled.

    ElementTree never fetches external entities; a DOCTYPE or ENTITY
    declaration is still rejected outright so a hostile feed cannot probe the
    parser. More than MAX_ITEMS entries means a truncated read for our
    purposes and is reported as a failed fetch, not a partial success.
    """
    head = body[:8].lstrip().lower()
    if not head.startswith(b"<"):
        raise RequestFailed("malformed RSS feed")
    lowered = body.lower()
    if b"<!doctype" in lowered or b"<!entity" in lowered:
        raise RequestFailed("RSS feed declares a DOCTYPE or entity")
    try:
        root = ET.fromstring(body)
    except ET.ParseError as error:
        raise RequestFailed("malformed RSS feed") from error
    raw_items = root.findall(".//item")
    if len(raw_items) > MAX_ITEMS:
        raise RequestFailed("truncated RSS feed")
    items = []
    for entry in raw_items:
        title = text_field(entry.findtext("title"), 300)
        link = (entry.findtext("link") or "").strip()
        slug = listing_slug(link)
        if not title or not slug:
            continue
        description = entry.findtext("description") or ""
        snippet = " ".join(BeautifulSoup(description, "html.parser").get_text(" ", strip=True).split())
        items.append(WwrItem(slug=slug, title=title, link=link, snippet=snippet[:500] or None))
    return items


def classify(item: WwrItem) -> str | None:
    """Return a rejection reason, or None for an explicit internship."""
    if listing_slug(item.link) != item.slug:
        return "listing URL is not an exact We Work Remotely posting"
    if TEST_POSTING.search(f"{item.title} {item.snippet or ''}"):
        return "test or sample posting"
    if AMBIGUOUS_TITLE.search(item.title):
        return "ambiguous entry-level role"
    if INTERN_TITLE.search(item.title):
        return None
    if FULLTIME_MARKERS.search(item.title):
        return "ordinary full-time role"
    return "not a clear internship"


def extract_board_links(page: str, boards: list[Board]) -> list[tuple[Board, str, str]]:
    """Find reviewed-board posting URLs among a listing page's outbound links."""
    registry = {board.key: board for board in boards}
    matches = []
    seen = set()
    for link in BeautifulSoup(page, "html.parser").select("a[href]"):
        target = str(link["href"]).strip()
        if not target.startswith("https://"):
            continue
        for (provider, board), entry in registry.items():
            hosts = POSTING_HOSTS[provider]
            if urlsplit(target).netloc.lower() not in hosts:
                continue
            segments = urlsplit(target).path.rstrip("/").split("/")[1:]
            posting_id = None
            if provider == "greenhouse" and len(segments) == 3 and segments[:2] == [board, "jobs"]:
                posting_id = segments[2]
            elif provider in {"lever", "ashby"} and segments[:1] == [board] and len(segments) in {2, 3}:
                suffix = "apply" if provider == "lever" else "application"
                if len(segments) == 2 or segments[2] == suffix:
                    posting_id = segments[1]
            if posting_id and posting_route(provider, board, posting_id, target) and (provider, board, posting_id) not in seen:
                seen.add((provider, board, posting_id))
                matches.append((entry, posting_id, target))
    return matches


def refresh_wwr(
    boards: list[Board],
    listings: dict[str, Any],
    public_id_of,
    fetch,
    audit,
) -> WwrResult:
    """Match RSS internship candidates to verified employer listings.

    `listings` maps public IDs to the current snapshot listings and is never
    mutated here; attribution updates are returned for the caller to apply.
    Any feed or page failure is inconclusive: it yields an error result and
    leaves every existing listing untouched.
    """
    result = WwrResult()
    try:
        response = fetch(WWR_FEED_URL, WWR_HOSTS)
        if response.status != 200:
            raise RequestFailed(f"feed HTTP {response.status}")
        if response.url != WWR_FEED_URL or response.content_type not in WWR_CONTENT_TYPES:
            raise RequestFailed("unexpected feed destination or response type")
        items = parse_feed(response.body)
    except RequestFailed as failure:
        result.error = str(failure)
        return result
    result.fetched = len(items)
    candidates = []
    seen_slugs = set()
    for item in items:
        if item.slug in seen_slugs:
            continue
        seen_slugs.add(item.slug)
        reason = classify(item)
        if reason is None:
            result.candidates += 1
            candidates.append(item)
        else:
            result.rejections[reason] += 1
    for item in candidates[:MAX_LISTING_PAGES]:
        try:
            page = fetch(item.link, WWR_HOSTS)
        except RequestFailed as failure:
            result.rejections[f"listing page unavailable ({failure})"] += 1
            continue
        if page.status != 200 or page.content_type != "text/html":
            result.rejections[f"listing page unavailable (HTTP {page.status})"] += 1
            continue
        body = page.body.decode("utf-8", errors="replace")
        if listing_slug(page.url) != item.slug:
            result.rejections["listing page redirected away from the exact posting"] += 1
            continue
        matches = extract_board_links(body, boards)
        if not matches:
            result.rejections["no verifiable employer application route"] += 1
            continue
        board, posting_id, _ = matches[0]
        target = listings.get(public_id_of(board.provider, board.board, posting_id))
        if target is None:
            result.rejections["no verifiable employer application route"] += 1
            continue
        if target.application_status != "open" or target.verification_status != "verified":
            result.rejections["employer listing not currently open"] += 1
            continue
        result.attributions[target.id] = item.link
        result.accepted += 1
        audit(f"  wwr/{item.slug} -> {board.provider}/{board.board} {posting_id}")
    for _ in candidates[MAX_LISTING_PAGES:]:
        result.rejections["listing page deferred beyond the refresh budget"] += 1
    return result
