"""First-party boards re-verify reviewed records and never auto-publish."""

from datetime import UTC, datetime

import pytest

from app.connectors.first_party import hub_posting_links, verify_first_party
from app.connectors.public_boards import Board, posting_route
from app.services.public_snapshot import Listing, merge_reviewed_baseline, public_id, refresh
from app.utils.public_http import RequestFailed, Response

NOW = datetime(2026, 12, 8, 10, tzinfo=UTC)
HUB = "https://www.pratham.org/get-involved/internships/"
DETAIL = "https://www.pratham.org/2026/11/10/hr-internship-delhi/"
APPLY = "https://forms.gle/2TacVYM2CPovUGTH8"
FORM = "https://docs.google.com/forms/d/e/example/viewform"
BOARD = Board(
    provider="first-party", board="pratham", employer="Pratham",
    careers_url="https://www.pratham.org/get-involved/job-opportunities/",
    board_url=HUB, cadence_hours=24,
)


def reviewed_listing(**overrides):
    values = {
        "posting_id": "hr-internship-delhi",
        "title": "HR Internship, Delhi",
        "location": "Delhi",
        "country": "IN",
        "work_mode": "On-site",
        "detail_url": DETAIL,
        "application_url": APPLY,
        "deadline": None,
        "deadline_date": None,
        "stipend": None,
        "compensation": None,
        "eligibility": "Bachelor's degree in Human Resources or related field.",
        "discovered_via": None,
        "attribution_url": None,
        "india_eligible": None,
        "id": public_id("first-party", "pratham", "hr-internship-delhi"),
        "duplicate_group": "0" * 32,
        "provider": "first-party",
        "board": "pratham",
        "employer": "Pratham",
        "source_url": DETAIL,
        "final_destination": APPLY,
        "posting_url": DETAIL,
        "application_status": "open",
        "verification_status": "verified",
        "evidence": "manual review",
        "last_check_outcome": "verified",
        "last_checked_at": NOW,
        "first_seen_at": NOW,
        "last_seen_at": NOW,
        "last_verified_at": NOW,
        "closed_at": None,
    }
    values.update(overrides)
    return Listing(**values)


def hub_page(*links):
    items = "".join(f'<li><a href="{link}">Role</a></li>' for link in links)
    content = f"<ul>{items}</ul>" if links else "<p>No open internships.</p>"
    return f"<main><h1>Open Internships</h1>{content}</main>".encode()


def posting_page(*links):
    anchors = "".join(f'<a href="{link}">Apply</a>' for link in links)
    return f"<main><h1>HR Internship, Delhi</h1><p>Delhi office</p>{anchors}</main>".encode()


def fake_fetch(hub_links=(DETAIL,), posting_links=(APPLY,), hub_status=200, posting_status=200,
               form_status=200, form_url=FORM, form_body=None):
    def fetch(url, hosts):
        if url == HUB:
            return Response(url, hub_status, "text/html", hub_page(*hub_links))
        if url == APPLY:
            body = b'<h1>HR Internship, Delhi</h1><form action="/forms/d/e/example/formResponse"></form>'
            return Response(form_url, form_status, "text/html", body if form_body is None else form_body)
        assert url == DETAIL
        return Response(url, posting_status, "text/html", posting_page(*posting_links))
    return fetch


def previous_snapshot(listings):
    from app.services.public_snapshot import Snapshot, SourceHealth
    return Snapshot(
        generated_at=NOW,
        sources=[SourceHealth(
            provider="first-party", board="pratham", employer="Pratham",
            careers_url=BOARD.careers_url, board_url=HUB, feed_url=HUB,
            cadence_hours=24, checked_at=NOW, last_success_at=NOW,
            outcome="success", fetched=1, accepted=1, candidates=1,
            rejections={}, error=None,
        )],
        listings=list(listings),
    )


def run(fetch, previous_listings, now=NOW):
    previous = previous_snapshot(previous_listings) if previous_listings is not None else None
    return refresh([BOARD], previous, fetch, lambda: now, lambda _: None)


def test_posting_route_matches_exact_first_party_slug_and_apply_hosts():
    assert posting_route("first-party", "pratham", "hr-internship-delhi", DETAIL) == "Detail"
    assert posting_route("first-party", "pratham", "hr-internship-delhi", DETAIL.rstrip("/")) == "Detail"
    assert posting_route("first-party", "pratham", "other-role", DETAIL) is None
    assert posting_route("first-party", "pratham", "hr-internship-delhi", APPLY) == "application"
    assert posting_route(
        "first-party", "pratham", "hr-internship-delhi",
        "https://docs.google.com/forms/d/e/abc123/viewform",
    ) == "application"
    assert posting_route(
        "first-party", "pratham", "hr-internship-delhi", "https://docs.google.com/spreadsheets/d/x",
    ) is None
    assert posting_route("first-party", "pratham", "hr-internship-delhi", "https://evil.test/x") is None
    assert posting_route("first-party", "unknown", "hr-internship-delhi", DETAIL) is None


def test_first_party_board_uses_hub_as_feed_url():
    assert BOARD.feed_url == HUB


def test_listing_requires_canonical_posting_link_and_clean_slug():
    import pytest
    from pydantic import ValidationError
    with pytest.raises(ValidationError):
        reviewed_listing(posting_url=None)
    with pytest.raises(ValidationError):
        reviewed_listing(posting_url="https://www.pratham.org/other-role/")
    with pytest.raises(ValidationError):
        reviewed_listing(posting_id="hr internship Delhi!")


def test_reverify_bumps_timestamps_and_keeps_first_seen():
    item = reviewed_listing()
    later = datetime(2026, 12, 9, 10, tzinfo=UTC)
    result = run(fake_fetch(), [item], later)
    updated, = result.listings
    assert updated.verification_status == "verified"
    assert updated.last_verified_at == later
    assert updated.first_seen_at == NOW
    assert updated.final_destination == FORM
    assert result.sources[0].outcome == "success"
    assert result.sources[0].accepted == 1


def test_hub_failure_touches_nothing():
    import json

    from app.connectors.public_boards import Board as ATSBoard

    item = reviewed_listing()
    other = ATSBoard(
        provider="greenhouse", board="fixture", employer="Test employer",
        careers_url="https://example.test/careers", board_url="https://boards.greenhouse.io/fixture",
        cadence_hours=24,
    )

    def fetch(url, hosts):
        if url == HUB:
            return Response(url, 500, "text/html", b"")
        return Response(url, 200, "application/json", json.dumps({"jobs": [], "meta": {"total": 0}}).encode())

    result = refresh([BOARD, other], previous_snapshot([item]), fetch, lambda: NOW, lambda _: None)
    assert result.sources[0].outcome == "error"
    assert result.listings == [item]


def test_absent_posting_counts_as_closed_after_complete_hub_fetch():
    item = reviewed_listing()
    result = run(fake_fetch(hub_links=()), [item])
    assert result.listings[0].application_status == "closed"


def test_posting_responses_map_to_closed_inconclusive_or_rejected():
    item = reviewed_listing()
    assert run(fake_fetch(posting_status=404), [item]).listings[0].application_status == "closed"
    inconclusive = run(fake_fetch(posting_status=429), [item]).listings[0]
    assert inconclusive.last_check_outcome == "inconclusive"
    assert inconclusive.last_verified_at == NOW
    changed = run(fake_fetch(posting_links=("https://forms.gle/DIFFERENT",)), [item]).listings[0]
    assert changed.last_check_outcome == "rejected"
    assert changed.verification_status == "unverified"
    assert changed.last_verified_at == NOW
    gone = run(fake_fetch(posting_links=()), [item]).listings[0]
    assert gone.verification_status == "unverified"


@pytest.mark.parametrize("options", [
    {"form_status": 401},
    {"form_url": "https://docs.google.com/forms/"},
    {"form_body": b'<h1>Careers</h1><form action="/forms/d/e/example/formResponse"></form>'},
    {"form_body": b'<h1>HR Internship, Delhi</h1><form action="/forms/d/e/other/formResponse"></form>'},
])
def test_posting_link_does_not_renew_an_unverified_application(options):
    item = reviewed_listing()
    later = datetime(2026, 12, 9, 10, tzinfo=UTC)
    result = run(fake_fetch(**options), [item], later)
    updated, = result.listings
    assert updated.verification_status == "unverified"
    assert updated.last_verified_at == NOW
    assert result.sources[0].accepted == 0


def test_form_that_stopped_accepting_responses_closes_the_listing():
    result = run(fake_fetch(form_body=b"<h1>This form is no longer accepting responses</h1>"), [reviewed_listing()])
    assert result.listings[0].application_status == "closed"


def test_cache_restore_carries_forward_new_reviews_without_rolling_back_newer_checks():
    item = reviewed_listing()
    later = datetime(2026, 12, 9, 10, tzinfo=UTC)
    previous = run(fake_fetch(form_status=401), [item], later)
    reviewed = previous_snapshot([item])
    assert merge_reviewed_baseline(previous_snapshot([]), reviewed).listings == [item]
    assert merge_reviewed_baseline(previous, reviewed).listings == previous.listings


def test_new_hub_links_are_reported_but_never_published():
    item = reviewed_listing()
    fresh = "https://www.pratham.org/2026/12/01/new-role/"
    result = run(fake_fetch(hub_links=(DETAIL, fresh)), [item])
    assert [entry.id for entry in result.listings] == [item.id]
    assert result.sources[0].rejections == {"awaiting manual review": 1}


def test_unconfigured_board_errors_and_publishes_nothing():
    import pytest

    from app.connectors.first_party import configured_board

    board = BOARD.model_copy(update={"board": "unreviewed"})
    assert not configured_board(board)
    with pytest.raises(RequestFailed, match="all board fetches failed"):
        refresh([board], None, fake_fetch(), lambda: NOW, lambda _: None)


def test_removed_board_keeps_listings_but_marks_them_unverified():
    import json

    item = reviewed_listing()
    previous = previous_snapshot([item])
    from app.connectors.public_boards import Board as ATSBoard
    other = ATSBoard(
        provider="greenhouse", board="fixture", employer="Test employer",
        careers_url="https://example.test/careers", board_url="https://boards.greenhouse.io/fixture",
        cadence_hours=24,
    )

    def fetch(url, hosts):
        return Response(url, 200, "application/json", json.dumps({"jobs": [], "meta": {"total": 0}}).encode())

    result = refresh([other], previous, fetch, lambda: NOW, lambda _: None)
    assert result.listings[0].verification_status == "unverified"
    assert result.listings[0].last_check_outcome == "rejected"


def test_hub_ignores_other_sections_and_rejects_unparseable_listing_rows():
    def fetch(url, hosts):
        assert url == HUB
        body = hub_page(DETAIL) + hub_page("https://evil.test/role")
        return Response(url, 200, "text/html", body)

    assert hub_posting_links(BOARD, fetch) == {DETAIL}
    with pytest.raises(RequestFailed, match="incomplete internship list"):
        hub_posting_links(BOARD, fake_fetch(hub_links=(DETAIL, "https://evil.test/role")))
    with pytest.raises(RequestFailed, match="missing its Open Internships section"):
        hub_posting_links(BOARD, lambda url, hosts: Response(url, 200, "text/html", b"<h1>Please wait</h1>"))
    assert verify_first_party(BOARD, reviewed_listing(), fake_fetch()).outcome == "verified"
