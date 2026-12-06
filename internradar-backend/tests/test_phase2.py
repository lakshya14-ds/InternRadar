"""Phase 2: aggregator discovery, dedup, eligibility evidence, schema compat."""

import json
from collections import Counter
from datetime import UTC, datetime, timedelta

import pytest

from app.connectors.public_boards import WWR_FEED_URL, Board, india_eligibility
from app.connectors.wwr_rss import (
    MAX_ITEMS, WwrItem, classify, extract_board_links, listing_slug, parse_feed,
    refresh_wwr,
)
from app.services.public_snapshot import Snapshot, public_id, refresh
from app.utils.public_http import RequestFailed, Response

NOW = datetime(2026, 12, 6, 10, tzinfo=UTC)
BOARD = Board(
    provider="greenhouse", board="fixture", employer="Test employer",
    careers_url="https://example.test/careers", board_url="https://boards.greenhouse.io/fixture",
    cadence_hours=24,
)
URL = "https://boards.greenhouse.io/fixture/jobs/421?gh_jid=421&ref=role"
FINAL = URL.replace("boards.greenhouse.io", "job-boards.greenhouse.io")
TITLE = "Data Science Intern"
RAW = {"id": 421, "title": TITLE, "absolute_url": URL, "location": {"name": "Bengaluru, India"}}
WWR_LINK = "https://weworkremotely.com/remote-jobs/testco-data-science-intern"


def application(title=TITLE):
    return f"""
    <main>
      <h1>{title}</h1>
      <form><input type="email" name="email"><button type="submit">Submit application</button></form>
    </main>
    """.encode()


def rss(items):
    entries = "".join(
        f"<item><title>{title}</title><link>{link}</link>"
        f"<description><![CDATA[{description}]]></description></item>"
        for title, link, description in items
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        f"<rss version=\"2.0\"><channel><title>WWR</title>{entries}</channel></rss>"
    ).encode()


def wwr_page(posting_url=URL):
    return (
        f"<html><body><h1>{TITLE}</h1>"
        f'<a href="{posting_url}">Apply on the company site</a></body></html>'
    ).encode()


def fake_fetch(jobs=(RAW,), final=FINAL, body=None, status=200, rss_items=None, listing_body=None):
    feed = rss(rss_items) if rss_items is not None else rss([])
    page = listing_body if listing_body is not None else wwr_page()

    def fetch(url, hosts):
        if url == BOARD.feed_url:
            return Response(url, 200, "application/json", json.dumps({
                "jobs": list(jobs), "meta": {"total": len(jobs)},
            }).encode())
        if url == WWR_FEED_URL:
            return Response(url, 200, "application/rss+xml", feed)
        if url == WWR_LINK:
            return Response(url, 200, "text/html", page)
        assert url in {URL, *(item["absolute_url"] for item in jobs)}
        return Response(final, status, "text/html", application() if body is None else body)

    return fetch


def run(fetch=None, previous=None, now=NOW):
    return refresh([BOARD], previous, fetch or fake_fetch(), lambda: now, lambda _: None)


def wwr_health(snapshot):
    matches = [item for item in snapshot.sources if item.provider == "weworkremotely"]
    assert len(matches) == 1
    return matches[0]


def test_wwr_parse_accepts_exact_postings_and_slugs():
    items = parse_feed(rss([
        ("Testco: Data Science Intern", WWR_LINK, "<p>Summer internship.</p>"),
        ("Other: Senior Engineer", "https://weworkremotely.com/remote-jobs/other-senior", "Staff role"),
    ]))
    assert [(item.slug, item.title) for item in items] == [
        ("testco-data-science-intern", "Testco: Data Science Intern"),
        ("other-senior", "Other: Senior Engineer"),
    ]
    assert listing_slug(WWR_LINK + "?utm_source=rss") == "testco-data-science-intern"
    assert listing_slug("https://weworkremotely.com/remote-jobs") is None
    assert listing_slug("http://weworkremotely.com/remote-jobs/x") is None


def test_wwr_parse_rejects_doctype_entity_and_truncated_feed():
    with pytest.raises(RequestFailed):
        parse_feed(b'<?xml version="1.0"?><!DOCTYPE rss [<!ENTITY x "y">]><rss/>')
    with pytest.raises(RequestFailed):
        parse_feed(b"<rss><channel>" + b"<item/>" * (MAX_ITEMS + 1) + b"</channel></rss>")
    with pytest.raises(RequestFailed):
        parse_feed(b"not xml at all {{{")


def test_wwr_classify_accepts_interns_and_rejects_the_rest():
    slug = "testco-data-science-intern"
    good = WwrItem(slug=slug, title="Acme: Software Engineer Intern", link=WWR_LINK, snippet=None)
    assert classify(good) is None
    co_op = WwrItem(slug=slug, title="Acme: Co-op, Backend", link=WWR_LINK, snippet=None)
    assert classify(co_op) is None
    cases = [
        ("[Test] Data Intern", None, "test or sample posting"),
        ("Acme: Sample Posting Engineer", "lorem ipsum role", "test or sample posting"),
        ("Acme: Senior Backend Engineer", None, "ordinary full-time role"),
        ("Acme: Junior Designer", "entry level role", "not a clear internship"),
        ("Acme: Internship Program Manager", None, "ambiguous entry-level role"),
        ("Acme: Talent Pool Summer 2027", None, "ambiguous entry-level role"),
    ]
    for title, snippet, reason in cases:
        item = WwrItem(slug=slug, title=title, link=WWR_LINK, snippet=snippet)
        assert classify(item) == reason
    mismatched = WwrItem(slug="other-slug", title="Acme: Intern", link=WWR_LINK, snippet=None)
    assert classify(mismatched) == "listing URL is not an exact We Work Remotely posting"


def test_wwr_extracts_only_reviewed_board_links():
    page = (
        '<a href="https://boards.greenhouse.io/fixture/jobs/421?gh_jid=421">Apply</a>'
        '<a href="https://boards.greenhouse.io/unreviewed/jobs/9">Unreviewed board</a>'
        '<a href="/remote-jobs/relative">Relative</a>'
        '<a href="https://example.test/apply">Random</a>'
    )
    assert extract_board_links(page, [BOARD]) == [(BOARD, "421", "https://boards.greenhouse.io/fixture/jobs/421?gh_jid=421")]
    assert extract_board_links(page, []) == []


def test_wwr_attaches_credit_to_verified_employer_listing():
    snapshot = run(fake_fetch(rss_items=[("Testco: Data Science Intern", WWR_LINK, "Summer role")]))
    item, = snapshot.listings
    assert item.id == public_id("greenhouse", "fixture", "421")
    assert item.verification_status == "verified"
    assert item.discovered_via == "weworkremotely"
    assert item.attribution_url == WWR_LINK
    health = wwr_health(snapshot)
    assert (health.outcome, health.fetched, health.candidates, health.accepted) == ("success", 1, 1, 1)
    assert snapshot.sources[0].candidates == 1


def test_wwr_never_creates_listings_and_keeps_duplicates_singular():
    missing = "https://boards.greenhouse.io/fixture/jobs/999?gh_jid=999"
    snapshot = run(fake_fetch(
        jobs=(),
        rss_items=[
            ("Testco: Data Science Intern", WWR_LINK, "Summer role"),
            ("Testco: Data Science Intern", WWR_LINK, "Summer role"),
        ],
        listing_body=wwr_page(missing),
    ))
    assert not snapshot.listings
    health = wwr_health(snapshot)
    assert health.accepted == 0
    assert health.fetched == 2 and health.candidates == 1
    assert health.rejections == {"no verifiable employer application route": 1}

    credited = run(fake_fetch(
        rss_items=[
            ("Testco: Data Science Intern", WWR_LINK, "Summer role"),
            ("Testco: Data Science Intern", WWR_LINK, "Summer role"),
        ],
    ))
    item, = credited.listings
    assert item.attribution_url == WWR_LINK
    assert wwr_health(credited).accepted == 1


def test_wwr_closed_or_generic_destinations_are_excluded():
    expired = {**RAW, "application_deadline": (NOW - timedelta(seconds=1)).isoformat()}
    previous = run()
    snapshot = run(
        fake_fetch(jobs=(expired,), rss_items=[("Testco: Data Science Intern", WWR_LINK, "x")]),
        previous, NOW + timedelta(hours=1),
    )
    assert snapshot.listings[0].application_status == "closed"
    assert snapshot.listings[0].discovered_via is None
    assert wwr_health(snapshot).rejections == {"employer listing not currently open": 1}

    redirected = run(fake_fetch(
        rss_items=[("Testco: Data Science Intern", WWR_LINK, "x")],
    ))
    assert redirected.listings[0].discovered_via == "weworkremotely"

    def moved_fetch(url, hosts):
        response = fake_fetch(rss_items=[("Testco: Data Science Intern", WWR_LINK, "x")])(url, hosts)
        if url == WWR_LINK:
            return Response("https://weworkremotely.com/remote-jobs", 200, "text/html", wwr_page())
        return response

    generic = run(moved_fetch)
    assert generic.listings[0].discovered_via is None
    assert wwr_health(generic).rejections == {"listing page redirected away from the exact posting": 1}


def test_wwr_failure_and_dropout_preserve_last_good_data():
    previous = run(fake_fetch(rss_items=[("Testco: Data Science Intern", WWR_LINK, "x")]))
    assert previous.listings[0].attribution_url == WWR_LINK

    def failing(url, hosts):
        if url == WWR_FEED_URL:
            return Response(url, 429, "application/rss+xml", b"")
        return fake_fetch(rss_items=[])(url, hosts)

    failed = run(failing, previous, NOW + timedelta(hours=1))
    assert failed.listings[0].attribution_url == WWR_LINK
    assert failed.listings[0].verification_status == "verified"
    health = wwr_health(failed)
    assert health.outcome == "error" and health.error == "feed HTTP 429"

    dropped = run(fake_fetch(rss_items=[]), previous, NOW + timedelta(hours=2))
    item, = dropped.listings
    assert item.verification_status == "verified"
    assert item.attribution_url == WWR_LINK
    assert item.application_status == "open"


def test_requisition_identity_dedups_discovery_and_separates_requisitions():
    key = public_id("greenhouse", "fixture", "421")
    snapshot = run(fake_fetch(rss_items=[("Testco: Data Science Intern", WWR_LINK, "x")]))
    assert [item.id for item in snapshot.listings] == [key]
    assert snapshot.listings[0].attribution_url == WWR_LINK

    jobs = (
        RAW,
        {**RAW, "id": 422, "absolute_url": "https://boards.greenhouse.io/fixture/jobs/422?gh_jid=422"},
    )

    def distinct_fetch(url, hosts):
        if url == BOARD.feed_url:
            return Response(url, 200, "application/json", json.dumps({
                "jobs": list(jobs), "meta": {"total": len(jobs)},
            }).encode())
        if url == WWR_FEED_URL:
            return Response(url, 200, "application/rss+xml", rss([]))
        twin = url.replace("boards.greenhouse.io", "job-boards.greenhouse.io")
        return Response(twin, 200, "text/html", application())

    distinct = run(distinct_fetch)
    assert len(distinct.listings) == 2


def test_india_eligibility_needs_evidence():
    assert india_eligibility(None) is None
    assert india_eligibility("") is None
    assert india_eligibility("Must be enrolled in an Indian university") is True
    assert india_eligibility("Open to applicants worldwide") is True
    assert india_eligibility("Must be authorized to work in the US") is False
    assert india_eligibility("Must be a US citizen") is False
    assert india_eligibility("Requires UK residency") is False
    assert india_eligibility("Currently pursuing a B.S. in Computer Science") is None
    assert india_eligibility("Authorized to work in the US or India") is True
    assert india_eligibility("Candidates based in India may apply") is True
    assert india_eligibility("Eligibility: Remote. Our customers are in India and worldwide.") is None
    assert india_eligibility("Open to applicants worldwide except India") is None
    assert india_eligibility("Open to applicants worldwide. Must be authorized to work in the US") is False

    snapshot = run()
    assert snapshot.listings[0].india_eligible is None


def test_phase1_snapshot_without_new_fields_still_validates():
    legacy = {
        "version": 1,
        "generated_at": NOW.isoformat(),
        "sources": [{
            "provider": "greenhouse", "board": "fixture", "employer": "Test employer",
            "careers_url": "https://example.test/careers",
            "board_url": "https://boards.greenhouse.io/fixture",
            "feed_url": BOARD.feed_url, "cadence_hours": 24,
            "checked_at": NOW.isoformat(), "last_success_at": NOW.isoformat(),
            "outcome": "success", "fetched": 1, "accepted": 1,
            "rejections": {}, "error": None,
        }],
        "listings": [{
            "posting_id": "421", "title": TITLE, "location": "Bengaluru, India",
            "country": None, "work_mode": None, "detail_url": URL,
            "application_url": URL, "posted_at": None, "deadline": None,
            "deadline_date": None, "stipend": None, "compensation": None,
            "eligibility": None, "id": public_id("greenhouse", "fixture", "421"),
            "duplicate_group": "0" * 32, "provider": "greenhouse", "board": "fixture",
            "employer": "Test employer", "source_url": URL, "final_destination": FINAL,
            "application_status": "open", "verification_status": "verified",
            "evidence": "exact posting with a visible application form",
            "last_check_outcome": "verified", "last_checked_at": NOW.isoformat(),
            "first_seen_at": NOW.isoformat(), "last_seen_at": NOW.isoformat(),
            "last_verified_at": NOW.isoformat(), "closed_at": None,
        }],
    }
    snapshot = Snapshot.model_validate(legacy)
    assert snapshot.sources[0].candidates == 0
    assert snapshot.listings[0].india_eligible is None
    assert snapshot.listings[0].discovered_via is None


def test_browse_only_platforms_receive_no_requests_and_no_records():
    seen_hosts = set()

    def recording(url, hosts):
        from urllib.parse import urlsplit

        seen_hosts.add(urlsplit(url).netloc)
        return fake_fetch(rss_items=[("Testco: Data Science Intern", WWR_LINK, "x")])(url, hosts)

    snapshot = run(recording)
    assert not (seen_hosts & {"hiringcafe.com", "wellfound.com", "www.ycombinator.com"})
    blob = json.dumps(snapshot.model_dump(mode="json"))
    assert "hiringcafe" not in blob and "wellfound" not in blob and "ycombinator" not in blob
    assert {item.provider for item in snapshot.listings} <= {"greenhouse", "lever", "ashby"}


def test_wwr_success_alone_cannot_publish_a_snapshot():
    def only_wwr(url, hosts):
        if url == WWR_FEED_URL:
            return Response(url, 200, "application/rss+xml", rss([]))
        raise RequestFailed("feed HTTP 500")

    with pytest.raises(RequestFailed):
        refresh([BOARD], None, only_wwr, lambda: NOW, lambda _: None)


def test_rate_limited_rss_is_inconclusive_for_closure():
    previous = run(fake_fetch(rss_items=[("Testco: Data Science Intern", WWR_LINK, "x")]))

    def limited(url, hosts):
        if url == WWR_FEED_URL:
            raise RequestFailed("request timed out")
        return fake_fetch(rss_items=[])(url, hosts)

    snapshot = run(limited, previous, NOW + timedelta(hours=49))
    item, = snapshot.listings
    assert item.application_status == "open"
    assert item.attribution_url == WWR_LINK
    assert wwr_health(snapshot).error == "request timed out"
