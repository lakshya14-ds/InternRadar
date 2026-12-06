"""Require an exact ATS posting and evidence of its application action."""

import json
import re
from dataclasses import dataclass
from datetime import date, datetime
from typing import Literal
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup, Tag

from app.connectors.public_boards import (
    Board, POSTING_HOSTS, Posting, advertised_terms, application_deadline, posting_route, text_field,
)
from app.utils.public_http import RequestFailed, UnsafeDestination

CLOSED_MESSAGE = re.compile(
    r"^(?:error(?:\s+404)?|404|(?:page|job|posting) not found|"
    r"(?:this |the )?(?:job(?: posting)?|position|posting|role|opportunity) "
    r"(?:(?:is |has been |has )?(?:closed|expired|no longer (?:available|accepting applications)|filled)|"
    r"is not available)|applications (?:are )?(?:now )?closed)[.!]?(?:$|\s*[.!]\s)",
    re.I,
)
APPLY_LABELS = {"apply", "apply now", "apply for this job", "apply for this role"}
SUBMIT_LABELS = {"submit application", "submit your application", "submit"}


@dataclass(frozen=True)
class Verification:
    outcome: Literal["verified", "rejected", "inconclusive", "closed"]
    evidence: str
    final_url: str | None = None
    http_status: int | None = None
    deadline: datetime | None = None
    deadline_date: date | None = None
    compensation: str | None = None
    eligibility: str | None = None
    stipend: str | None = None


def normalized(value: str) -> str:
    return " ".join(value.split()).casefold()


def visible(node: Tag) -> bool:
    return all(
        not element.has_attr("hidden") and element.get("aria-hidden") != "true"
        and element.name not in {"template", "noscript"}
        for element in [node, *node.parents]
        if isinstance(element, Tag)
    )


def application_form(page: BeautifulSoup, board: Board, job: Posting, url: str) -> bool:
    for form in page.select("form"):
        if form.get("action") and not posting_route(
            board.provider, board.board, job.posting_id, urljoin(url, str(form["action"])),
        ):
            continue
        email = form.select_one('input[type="email"], input[name="email"], input#email')
        if not email or not visible(email):
            continue
        for control in form.select("button, input[type=submit]"):
            label = str(control.get("value") or control.get_text(" ", strip=True))
            if (
                visible(control) and not control.has_attr("disabled")
                and control.get("aria-disabled") != "true" and normalized(label) in SUBMIT_LABELS
            ):
                return True
    return False


def ashby_application(page: BeautifulSoup, board: Board, job: Posting) -> tuple[dict, str | None]:
    """Read the initial state of Ashby's public application page."""
    for script in page.find_all("script", src=False):
        data = script.string or ""
        match = re.search(r"window\.__appData\s*=\s*", data)
        if not match:
            continue
        try:
            state, _ = json.JSONDecoder().raw_decode(data[match.end():])
        except ValueError:
            break
        if not isinstance(state, dict):
            break
        organization = state.get("organization")
        posting = state.get("posting")
        if (
            isinstance(organization, dict)
            and organization.get("hostedJobsPageSlug") == board.board
            and organization.get("isDemoOrg") is False
            and state.get("maintenanceMode") is False
            and isinstance(posting, dict)
            and posting.get("id") == job.posting_id
            and isinstance(posting.get("title"), str)
            and normalized(posting["title"]) == normalized(job.title)
            and posting.get("isListed") is True
            and posting.get("isConfidential") is False
            and posting.get("__typename") == "JobPostingDetails"
        ):
            return posting, text_field(organization.get("timezone"))
    return {}, None


def verify(board: Board, job: Posting, fetch) -> Verification:
    url = job.application_url
    hosts = POSTING_HOSTS[board.provider]
    for _ in range(2):
        try:
            response = fetch(url, hosts)
        except UnsafeDestination:
            return Verification("rejected", "redirect outside approved destinations")
        except RequestFailed as error:
            return Verification("inconclusive", str(error))

        code = response.status
        if not posting_route(board.provider, board.board, job.posting_id, response.url):
            return Verification("rejected", "application redirected away from the exact posting", http_status=code)
        if code in {404, 410}:
            return Verification("closed", f"exact posting returned HTTP {code}", http_status=code)
        if code in {403, 408, 429} or code >= 500:
            return Verification("inconclusive", f"application HTTP {code}", http_status=code)
        if code != 200 or response.content_type != "text/html":
            return Verification("rejected", f"unexpected application response (HTTP {code})", http_status=code)

        page = BeautifulSoup(response.body.decode("utf-8", errors="replace"), "html.parser")
        titles = [node.get_text(" ", strip=True) for node in page.select("title, h1, h2") if visible(node)]
        alerts = [node.get_text(" ", strip=True) for node in page.select('[role="alert"], main > p') if visible(node)]
        if any(CLOSED_MESSAGE.match(normalized(title)) for title in titles + alerts):
            return Verification("closed", "provider displays a closure or error message", http_status=code)

        if board.provider == "ashby" and posting_route(board.provider, board.board, job.posting_id, response.url) == "application":
            state, employer_timezone = ashby_application(page, board, job)
            if state:
                description = BeautifulSoup(state.get("descriptionHtml") or "", "html.parser")
                eligibility, stipend = advertised_terms(description)
                deadline, deadline_date = application_deadline(state.get("applicationDeadline"), employer_timezone)
                return Verification(
                    "verified", "exact posting in the provider-hosted application state", response.url, code,
                    deadline=deadline, deadline_date=deadline_date,
                    compensation=text_field(state.get("compensationTierSummary")),
                    eligibility=eligibility,
                    stipend=stipend,
                )

        if normalized(job.title) not in {normalized(title) for title in titles}:
            return Verification("rejected", "destination does not display the source title", http_status=code)
        if application_form(page, board, job, response.url):
            eligibility, stipend = advertised_terms(page)
            pay_ranges = [
                node.get_text(" ", strip=True)
                for node in page.select(".job__pay-ranges .pay-range > p.body")
                if visible(node)
            ] if board.provider == "greenhouse" else []
            return Verification(
                "verified", "exact posting with a visible application form", response.url, code,
                compensation=text_field(" / ".join(dict.fromkeys(pay_ranges))),
                eligibility=eligibility, stipend=stipend,
            )

        for link in page.select("a[href]"):
            if not visible(link) or normalized(link.get_text(" ", strip=True)) not in APPLY_LABELS:
                continue
            target = urljoin(response.url, str(link["href"]))
            if posting_route(board.provider, board.board, job.posting_id, target) == "application" and target != url:
                url = target
                break
        else:
            return Verification("rejected", "same-role application action was not found", http_status=code)

    return Verification("rejected", "same-role application action did not reach a form")
