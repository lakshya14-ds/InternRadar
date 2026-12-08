"""Read complete, official boards without the legacy India-only normalization."""

import json
import re
from datetime import UTC, date, datetime, time, timedelta, timezone
from pathlib import Path
from typing import Any, Literal
from urllib.parse import parse_qs, urlencode, urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from bs4 import BeautifulSoup
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

from app.connectors.ashby_connector import board_feed_url as ashby_feed
from app.connectors.greenhouse_connector import board_feed_url as greenhouse_feed
from app.connectors.lever_connector import board_feed_url as lever_feed
from app.utils.public_http import RequestFailed, approved_url

Provider = Literal["greenhouse", "lever", "ashby", "weworkremotely", "first-party"]
WorkMode = Literal["Remote", "Hybrid", "On-site"]
WWR_FEED_URL = "https://weworkremotely.com/remote-jobs.rss"
FEED_URLS = {
    "greenhouse": greenhouse_feed, "lever": lever_feed, "ashby": ashby_feed,
    "weworkremotely": lambda board: WWR_FEED_URL,
}
POSTING_HOSTS = {
    "greenhouse": frozenset({"boards.greenhouse.io", "job-boards.greenhouse.io"}),
    "lever": frozenset({"jobs.lever.co"}),
    "ashby": frozenset({"jobs.ashbyhq.com"}),
    "weworkremotely": frozenset({"weworkremotely.com"}),
}
# Reviewed host rules for first-party boards, keyed by board slug. A board is
# refreshable only when it appears here; records are created by manual review
# alone (see app/connectors/first_party.py and docs/source-expansion-audit.md).
FIRST_PARTY_POSTING_HOSTS = {
    "pratham": frozenset({"pratham.org", "www.pratham.org"}),
}
FIRST_PARTY_APPLY_HOSTS = {
    "pratham": frozenset({"docs.google.com", "forms.gle"}),
}
# Hub links count as posting candidates only under these paths, so nav and
# footer links never pollute the manual review queue.
FIRST_PARTY_POSTING_PATHS = {
    "pratham": re.compile(r"^/\d{4}/\d{2}/\d{2}/[^/]+/?$"),
}
UUID = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", re.I)
INTERN_TITLE = re.compile(r"\b(?:interns?|internships?|co[- ]op)\b", re.I)
AMBIGUOUS_TITLE = re.compile(
    r"\b(?:internship (?:program )?(?:manager|coordinator|recruiter)|"
    r"(?:manager|coordinator|recruiter)\s+(?:of|for)\s+(?:interns|internships)|"
    r"talent pool|expression of interest|fellowship)\b", re.I
)
ELIGIBILITY = re.compile(
    r"^(?:eligibility\s*[:–-]|(?:open to|accepting) (?:applicants|candidates|applications)|"
    r"(?:applicants|candidates)\s+(?:must|(?:based|residing|located) in)|"
    r"(?:must be|currently) (?:currently )?(?:enrolled|pursuing|based|residing|located)|"
    r"(?:must|you must) (?:be (?:authorized|eligible) to work|have (?:valid )?work authori[sz]ation))",
    re.I,
)
STIPEND = re.compile(
    r"\bstipend\s*[:–-]\s*\S|\b(?:offers?|provides?|receives?|includes?)\b[^.!?]{0,90}\bstipend\b",
    re.I,
)
INDIA_ELIGIBLE = re.compile(
    r"\b(?:open to|accepting) (?:applicants|candidates|applications) (?:from |in )?"
    r"(?:india|worldwide|globally|anywhere in the world)\b|"
    r"\b(?:applicants|candidates) (?:from|based in|residing in|located in) india (?:can|may|are eligible to) apply\b|"
    r"\bmust (?:be (?:based|residing|located) in india|reside in india)\b|"
    r"\benrolled (?:in|at) (?:an? )?indian (?:university|college|institution)\b|"
    r"\b(?:authori[sz]ed|eligible) to work in (?:the (?:us|united states) or )?india\b",
    re.I,
)
AMBIGUOUS_GEOGRAPHY = re.compile(
    r"\b(?:except|excluding|outside|other than|not from|not in|not be based in) india\b|"
    r"\b(?:not|never|unable to) (?:eligible|accepting|open to)\b",
    re.I,
)
RESTRICTED_AUTHORIZATION = re.compile(
    r"\b(?:us|u\.s\.|u\.s\.a\.|uk|u\.k\.|eu|canadian|australian|singaporean|american)\s+"
    r"(?:citizen|citizenship|national|resident|residency)\b|"
    r"authori[sz]ed to work in the (?:united states|us|u\.s\.|united kingdom|uk|eu|european union|canada|australia|singapore)\b|"
    r"eligible to work in the (?:united states|us|u\.s\.|united kingdom|uk|eu|european union|canada|australia|singapore)\b|"
    r"work authori[sz]ation (?:in|for) the (?:united states|us|u\.s\.|united kingdom|uk|eu|european union|canada|australia|singapore)\b",
    re.I,
)


class PublicModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Board(PublicModel):
    provider: Provider
    board: str = Field(pattern=r"^[a-zA-Z0-9_-]+$")
    employer: str
    careers_url: str
    board_url: str
    cadence_hours: int = Field(gt=0, le=48)
    internship_title_required: bool = Field(default=False, exclude=True)

    @property
    def feed_url(self) -> str:
        # A first-party board has no machine feed; the refresh rechecks the
        # organizer hub page configured as its board URL.
        if self.provider == "first-party":
            return self.board_url
        return FEED_URLS[self.provider](self.board)

    @property
    def key(self) -> tuple[Provider, str]:
        return self.provider, self.board


class Posting(PublicModel):
    posting_id: str = Field(pattern=r"^[a-zA-Z0-9_-]+$")
    title: str = Field(min_length=1, max_length=300)
    location: str | None = None
    country: str | None = None
    work_mode: WorkMode | None = None
    detail_url: str
    application_url: str
    posted_at: AwareDatetime | None = None
    deadline: AwareDatetime | None = None
    deadline_date: date | None = None
    stipend: str | None = None
    compensation: str | None = None
    eligibility: str | None = None
    # Discovery credit for aggregator-assisted finds. The employer ATS record
    # stays authoritative; these fields never change listing identity.
    discovered_via: str | None = None
    attribution_url: str | None = None
    # Evidence-backed openness to applicants in India. Unknown stays None and
    # the listing remains discoverable in the broader results.
    india_eligible: bool | None = None


def india_eligibility(eligibility: str | None) -> bool | None:
    """Infer openness to applicants in India from eligibility evidence only.

    Work location never implies eligibility. Positive evidence (India or
    worldwide wording) returns True; an explicit other-country-only work
    authorization requirement returns False; anything else stays unknown.
    """
    if not eligibility:
        return None
    if AMBIGUOUS_GEOGRAPHY.search(eligibility):
        return None
    if RESTRICTED_AUTHORIZATION.search(eligibility):
        remainder = re.sub(r"\b(?:the )?(?:us|united states) or india\b", "India", eligibility, flags=re.I)
        if RESTRICTED_AUTHORIZATION.search(remainder):
            return False
    return True if INDIA_ELIGIBLE.search(eligibility) else None


def load_boards() -> list[Board]:
    path = Path(__file__).resolve().parents[1] / "config/public_boards.json"
    boards = [Board.model_validate(item) for item in json.loads(path.read_text(encoding="utf-8"))]
    if not boards or len({board.key for board in boards}) != len(boards):
        raise ValueError("the reviewed board registry is empty or has duplicate boards")
    return boards


def posting_route(provider: Provider, board: str, posting_id: str, url: str) -> str | None:
    """Recognize an exact hosted posting path, including its board and job ID."""
    if provider == "first-party":
        posting_hosts = FIRST_PARTY_POSTING_HOSTS.get(board, frozenset())
        apply_hosts = FIRST_PARTY_APPLY_HOSTS.get(board, frozenset())
        if not approved_url(url, posting_hosts | apply_hosts):
            return None
        parts = urlsplit(url)
        host = parts.netloc.lower()
        if host in posting_hosts:
            slug = parts.path.rstrip("/").rsplit("/", 1)[-1]
            shape = FIRST_PARTY_POSTING_PATHS.get(board)
            return "Detail" if shape and shape.fullmatch(parts.path) and slug == posting_id else None
        if host == "docs.google.com" and re.fullmatch(r"/forms/d/(?:e/)?[a-zA-Z0-9_-]+/viewform", parts.path):
            return "application"
        if host == "forms.gle" and re.fullmatch(r"/[a-zA-Z0-9_-]+/?", parts.path):
            return "application"
        return None
    if not approved_url(url, POSTING_HOSTS[provider]):
        return None
    parts = urlsplit(url)
    segments = parts.path.rstrip("/").split("/")[1:]
    if provider == "greenhouse":
        aliases = parse_qs(parts.query, keep_blank_values=True)
        if any(ids != [posting_id] for key, ids in aliases.items() if key.lower() in {"gh_jid", "token"}):
            return None
        return "Detail" if segments == [board, "jobs", posting_id] else None
    if provider == "weworkremotely":
        # Attribution links keep the feed's exact URL, including any query.
        return "Detail" if segments == ["remote-jobs", posting_id] else None
    if segments == [board, posting_id]:
        return "Detail"
    suffix = "apply" if provider == "lever" else "application"
    return "application" if segments == [board, posting_id, suffix] else None


def text_field(value: Any, limit: int = 300) -> str | None:
    return " ".join(value.split())[:limit] or None if isinstance(value, str) else None


def timestamp(value: Any) -> datetime | None:
    if not isinstance(value, str):
        return None
    try:
        time = datetime.fromisoformat(value)
    except ValueError:
        return None
    return time.astimezone(UTC) if time.tzinfo is not None else None


def application_deadline(value: Any, employer_timezone: str | None = None) -> tuple[datetime | None, date | None]:
    if isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        try:
            employer_date = date.fromisoformat(value)
            next_day = employer_date + timedelta(days=1)
        except (ValueError, OverflowError):
            return None, None
        # When only a date is public, stop by the earliest possible end of that date.
        zone = timezone(timedelta(hours=14))
        if employer_timezone:
            try:
                return datetime.combine(next_day, time.min, ZoneInfo(employer_timezone)).astimezone(UTC), employer_date
            except (ZoneInfoNotFoundError, ValueError):
                pass
        return datetime.combine(next_day, time.min, zone).astimezone(UTC), employer_date
    if not isinstance(value, str):
        return None, None
    try:
        deadline = datetime.fromisoformat(value)
    except ValueError:
        return None, None
    return (deadline if deadline.tzinfo is not None else None), None


def advertised_terms(page: BeautifulSoup) -> tuple[str | None, str | None]:
    """Preserve short, explicit terms from the employer's public description."""
    eligibility = []
    stipend = None
    for element in page.select("p, li"):
        if element.find_parent(["form", "template", "noscript"]) or element.has_attr("hidden"):
            continue
        sentence = " ".join(element.get_text(" ", strip=True).split())
        if len(sentence) <= 250 and ELIGIBILITY.match(sentence) and sentence not in eligibility:
            eligibility.append(sentence)
        if len(sentence) <= 300 and STIPEND.search(sentence):
            stipend = sentence
    return " ".join(eligibility[:2]) or None, stipend


def posting_id_for(board: Board, raw: dict[str, Any]) -> str:
    supplied_id = raw.get("id")
    if board.provider == "greenhouse" and type(supplied_id) is int and supplied_id > 0:
        return str(supplied_id)
    if board.provider == "ashby" and supplied_id is None:
        # Ashby's public response documents the hosted URL, whose UUID is the posting ID.
        job_url = raw.get("jobUrl")
        if isinstance(job_url, str) and approved_url(job_url, POSTING_HOSTS["ashby"]):
            parts = urlsplit(job_url).path.rstrip("/").split("/")
            if len(parts) == 3 and parts[1] == board.board:
                supplied_id = parts[2]
    if board.provider != "greenhouse" and isinstance(supplied_id, str) and UUID.fullmatch(supplied_id):
        return supplied_id
    raise RequestFailed("missing or malformed posting ID")


def fetch_board(board: Board, fetch) -> dict[str, dict[str, Any]]:
    url = board.feed_url
    allowed = frozenset({urlsplit(url).netloc})

    def read_json(request_url: str) -> Any:
        response = fetch(request_url, allowed)
        if response.status != 200:
            raise RequestFailed(f"feed HTTP {response.status}")
        if response.url != request_url or response.content_type != "application/json":
            raise RequestFailed("unexpected feed destination or response type")
        try:
            return json.loads(response.body)
        except ValueError as error:
            raise RequestFailed("invalid feed JSON") from error

    if board.provider == "lever":
        jobs = []
        page_size = 100
        for offset in range(0, 2000, page_size):
            query = urlencode({"mode": "json", "skip": offset, "limit": page_size})
            page = read_json(f"{url}?{query}")
            if not isinstance(page, list) or len(page) > page_size:
                raise RequestFailed("invalid Lever feed page")
            jobs.extend(page)
            if len(page) < page_size:
                break
        else:
            raise RequestFailed("Lever board exceeded the pagination limit")
    else:
        payload = read_json(f"{url}?includeCompensation=true" if board.provider == "ashby" else url)
        if not isinstance(payload, dict) or not isinstance(payload.get("jobs"), list):
            raise RequestFailed("feed has no complete jobs list")
        jobs = payload["jobs"]
        if board.provider == "greenhouse" and (
            not isinstance(payload.get("meta"), dict) or payload["meta"].get("total") != len(jobs)
        ):
            raise RequestFailed("Greenhouse feed total does not match the jobs list")

    postings = {}
    title_key = "text" if board.provider == "lever" else "title"
    for job in jobs:
        if not isinstance(job, dict) or not text_field(job.get(title_key)):
            raise RequestFailed("invalid posting in board feed")
        posting_id = posting_id_for(board, job)
        if posting_id in postings:
            raise RequestFailed("duplicate posting ID in board feed")
        postings[posting_id] = job
    return postings


def normalize(board: Board, posting_id: str, raw: dict[str, Any]) -> tuple[Posting | None, str]:
    if any(raw.get(flag) for flag in ("is_mock", "isMock", "is_fixture", "is_fallback")):
        return None, "fixture or fallback record"

    title = text_field(raw.get("text" if board.provider == "lever" else "title"))
    if not title:
        return None, "missing title"
    categories = raw.get("categories") or {}
    location_data = raw.get("location") or {}
    metadata = {
        entry["name"].lower(): entry.get("value")
        for entry in (raw.get("metadata") or [])
        if isinstance(entry, dict) and isinstance(entry.get("name"), str)
    }
    employment = raw.get("employmentType") or metadata.get("employment type")
    location = raw.get("location")
    country = None
    eligibility = None
    stipend = None
    if board.provider == "greenhouse":
        location = location_data.get("name")
        detail = raw.get("absolute_url")
    elif board.provider == "lever":
        employment = categories.get("commitment")
        locations = categories.get("allLocations")
        location = " / ".join(locations) if isinstance(locations, list) and all(
            isinstance(value, str) for value in locations
        ) else categories.get("location")
        detail = raw.get("hostedUrl")
        country = text_field(raw.get("country"))
    else:
        if raw.get("isListed") is not True:
            return None, "not publicly listed on Ashby"
        detail = raw.get("jobUrl")
        address = raw.get("address") or {}
        country = text_field((address.get("postalAddress") or {}).get("addressCountry"))

    commitment = re.sub(r"[^a-z]", "", str(employment or "").lower())
    explicit_intern = commitment in {"intern", "internship", "internfulltime", "fulltimeintern", "coop"}
    has_internship_title = INTERN_TITLE.search(title) is not None
    if AMBIGUOUS_TITLE.search(title) or (
        not explicit_intern and (
            not has_internship_title
            or commitment not in {"", "fulltime", "parttime", "temporary", "contract"}
        )
    ):
        return None, "not a clear internship"
    if board.internship_title_required and not has_internship_title:
        return None, "internship title required for this board"

    application = raw.get("applyUrl") or detail
    if not isinstance(detail, str) or posting_route(board.provider, board.board, posting_id, detail) != "Detail":
        return None, "detail URL does not identify the exact posting"
    if not isinstance(application, str) or not posting_route(board.provider, board.board, posting_id, application):
        return None, "application URL does not identify the exact posting"

    if board.provider == "lever":
        fragments = [raw.get("description"), raw.get("additional")]
        fragments.extend(entry.get("content") for entry in (raw.get("lists") or []) if isinstance(entry, dict))
        description = BeautifulSoup(" ".join(item for item in fragments if isinstance(item, str)), "html.parser")
        eligibility, stipend = advertised_terms(description)

    mode = raw.get("workplaceType") or metadata.get("workplace type")
    normalized_mode: WorkMode | None = None
    if isinstance(mode, str):
        normalized_mode = {
            "remote": "Remote", "hybrid": "Hybrid", "onsite": "On-site", "on-site": "On-site",
        }.get(mode.lower())
    if not normalized_mode and raw.get("isRemote") is True:
        normalized_mode = "Remote"

    compensation = raw.get("compensation")
    salary_range = raw.get("salaryRange")
    pay = text_field(compensation.get("scrapeableCompensationSalarySummary")) if isinstance(compensation, dict) else None
    if isinstance(salary_range, dict):
        low, high, currency, interval = (salary_range.get(key) for key in ("min", "max", "currency", "interval"))
        if type(low) in (int, float) and type(high) in (int, float) and isinstance(currency, str) and isinstance(interval, str):
            pay = f"{low:,}–{high:,} {currency} ({interval})"

    deadline, deadline_date = application_deadline(
        raw.get("application_deadline") or raw.get("applicationDeadline") or metadata.get("application deadline")
    )
    return Posting(
        posting_id=posting_id,
        title=title,
        location=text_field(location),
        country=country.upper() if country and len(country) == 2 else country,
        work_mode=normalized_mode,
        detail_url=detail,
        application_url=application,
        posted_at=timestamp(raw.get("publishedAt") or raw.get("first_published")),
        deadline=deadline,
        deadline_date=deadline_date,
        stipend=text_field(metadata.get("stipend")) or stipend,
        compensation=pay,
        eligibility=text_field(metadata.get("eligibility"), 500) or eligibility,
    ), ""
