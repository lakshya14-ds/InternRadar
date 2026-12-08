"""Re-verify manually reviewed first-party listings against the organizer hub.

First-party boards (organizer-owned posting pages) have no machine feed, so
the scheduled refresh never creates listings here. Records enter the snapshot
only through manual review with recorded evidence
(see docs/source-expansion-audit.md). Each refresh re-verifies the known
listings for a configured board:

- the hub fetch must succeed completely, otherwise the board errors and no
  listing from it is touched (a failed fetch is unknown, never a closure);
- a known posting URL absent from the hub counts as closed;
- a known posting is re-verified only when the exact page still links to a
  public application form that identifies the same role and accepts responses.

Hub links that match no known listing are reported as awaiting manual review
and are never published automatically.
"""

from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup

from app.connectors.public_boards import (
    FIRST_PARTY_APPLY_HOSTS, FIRST_PARTY_POSTING_HOSTS, FIRST_PARTY_POSTING_PATHS,
    Board, Posting, posting_route,
)
from app.utils.posting_verification import CLOSED_MESSAGE, Verification, normalized, visible
from app.utils.public_http import RequestFailed, UnsafeDestination, approved_url


def normalize_link(url: str) -> str:
    """Compare hub links tolerant of a single trailing slash only."""
    return url.rstrip("/") if url.endswith("/") and not url.endswith("//") else url


def hub_posting_links(board: Board, fetch) -> set[str]:
    """Fetch the organizer hub completely and return its posting links."""
    hosts = FIRST_PARTY_POSTING_HOSTS[board.board]
    shape = FIRST_PARTY_POSTING_PATHS[board.board]
    response = fetch(board.board_url, hosts)
    if response.status != 200 or response.content_type != "text/html":
        raise RequestFailed(f"hub HTTP {response.status}")
    page = BeautifulSoup(response.body.decode("utf-8", errors="replace"), "html.parser")
    headings = ("h1", "h2", "h3", "h4", "h5", "h6")
    heading = next((tag for tag in page.find_all(headings)
                    if visible(tag) and normalized(tag.get_text(" ", strip=True)) == "open internships"), None)
    if heading is None:
        raise RequestFailed("hub is missing its Open Internships section")
    section = heading.find_next([*headings, "ul", "ol", "p"])
    if section is None:
        raise RequestFailed("hub is missing its internship list")
    if section.name == "p" and normalized(section.get_text(" ", strip=True)).rstrip(".") in {
        "there are no open internships", "no open internships", "no internships are currently available",
    }:
        return set()
    if section.name not in {"ul", "ol"}:
        raise RequestFailed("hub did not return its internship list")
    links = set()
    for row in section.find_all("li", recursive=False):
        candidates = {urljoin(response.url, str(tag["href"])).split("#", 1)[0]
                      for tag in row.select("a[href]") if visible(tag)}
        approved = {url for url in candidates if approved_url(url, hosts) and shape.fullmatch(urlsplit(url).path)}
        if len(approved) != 1:
            raise RequestFailed("hub returned an incomplete internship list")
        links.update(approved)
    if not links:
        raise RequestFailed("hub returned an incomplete internship list")
    return links


def verify_first_party(board: Board, job: Posting, fetch) -> Verification:
    """Re-verify one reviewed listing against its live posting page."""
    posting_hosts = FIRST_PARTY_POSTING_HOSTS[board.board]
    apply_hosts = FIRST_PARTY_APPLY_HOSTS[board.board]
    try:
        response = fetch(job.detail_url, posting_hosts)
    except UnsafeDestination:
        return Verification("rejected", "posting redirected outside approved destinations")
    except RequestFailed as error:
        return Verification("inconclusive", str(error))

    code = response.status
    if not posting_route(board.provider, board.board, job.posting_id, response.url):
        return Verification("rejected", "posting redirected away from the exact posting", http_status=code)
    if code in {404, 410}:
        return Verification("closed", f"exact posting returned HTTP {code}", http_status=code)
    if code in {403, 408, 429} or code >= 500:
        return Verification("inconclusive", f"posting HTTP {code}", http_status=code)
    if code != 200 or response.content_type != "text/html":
        return Verification("rejected", f"unexpected posting response (HTTP {code})", http_status=code)

    page = BeautifulSoup(response.body.decode("utf-8", errors="replace"), "html.parser")
    headings = [normalized(tag.get_text(" ", strip=True)) for tag in page.select("h1, h2, [role=alert]") if visible(tag)]
    if any(CLOSED_MESSAGE.match(text) for text in headings):
        return Verification("closed", "organizer posting says applications are closed", http_status=code)
    if normalized(job.title) not in headings:
        return Verification("rejected", "posting does not identify the reviewed role", http_status=code)
    apply_links = set()
    for tag in page.select("a[href]"):
        target = urljoin(response.url, str(tag["href"]))
        if approved_url(target, apply_hosts) and posting_route(
            board.provider, board.board, job.posting_id, target,
        ) == "application":
            apply_links.add(target)
    recorded = normalize_link(job.application_url)
    if any(normalize_link(link) == recorded for link in apply_links):
        return verify_application(board, job, fetch)
    if apply_links:
        return Verification(
            "rejected", "apply link changed; needs manual review", http_status=code,
        )
    return Verification("rejected", "apply link no longer on the posting", http_status=code)


def verify_application(board: Board, job: Posting, fetch) -> Verification:
    hosts = FIRST_PARTY_APPLY_HOSTS[board.board]
    try:
        response = fetch(job.application_url, hosts)
    except UnsafeDestination:
        return Verification("rejected", "application redirected outside approved form hosts")
    except RequestFailed as error:
        return Verification("inconclusive", f"application could not be checked: {error}")

    code = response.status
    parts = urlsplit(response.url)
    if parts.hostname != "docs.google.com" or posting_route(board.provider, board.board, job.posting_id, response.url) != "application":
        return Verification("rejected", "application did not resolve to a specific form", http_status=code)
    if code in {408, 429} or code >= 500:
        return Verification("inconclusive", f"application HTTP {code}", http_status=code)
    if code != 200 or response.content_type != "text/html":
        return Verification("rejected", f"application could not be verified signed out (HTTP {code})", http_status=code)

    page = BeautifulSoup(response.body.decode("utf-8", errors="replace"), "html.parser")
    sections = [normalized(tag.get_text(" ", strip=True)) for tag in page.select("title, h1, [role=heading], [role=option], [role=radio], option") if visible(tag)]
    if "no longer accepting responses" in normalized(page.get_text(" ", strip=True)):
        return Verification("closed", "application form is no longer accepting responses", http_status=code)
    target = response.url.split("?", 1)[0].split("#", 1)[0].removesuffix("viewform") + "formResponse"
    has_form = any(
        urljoin(response.url, str(tag["action"])).split("?", 1)[0] == target
        for tag in page.select("form[action]") if visible(tag)
    )
    if not has_form or normalized(job.title) not in sections:
        return Verification("rejected", "public application form does not confirm the exact role", http_status=code)
    return Verification("verified", "exact organizer posting with public role-specific application form", response.url, code)


def configured_board(board: Board) -> bool:
    """A first-party board refreshes only with reviewed host rules."""
    return (
        board.board in FIRST_PARTY_POSTING_HOSTS
        and board.board in FIRST_PARTY_APPLY_HOSTS
        and board.board in FIRST_PARTY_POSTING_PATHS
    )
