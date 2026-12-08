"""The public feed uses only complete boards and verified employer destinations."""

import json
from datetime import UTC, datetime, timedelta

import pytest

from app.connectors.public_boards import Board, application_deadline
from app.scheduler.scheduler import InternshipScheduler
from app.services.public_snapshot import main, public_id, publish, read_snapshot, refresh
from app.utils import public_http
from app.utils.public_http import RequestFailed, Response, UnsafeDestination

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


def application(title=TITLE):
    return f"""
    <main>
      <h1>{title}</h1><p>Help maintain our 404 diagnostics.</p>
      <form><input type="email" name="email"><button type="submit">Submit application</button></form>
    </main>
    """.encode()


def fake_fetch(jobs=(RAW,), final=FINAL, body=None, status=200, total=None):
    def fetch(url, hosts):
        if url == BOARD.feed_url:
            return Response(url, 200, "application/json", json.dumps({
                "jobs": list(jobs), "meta": {"total": len(jobs) if total is None else total},
            }).encode())
        assert url in {URL, *(item["absolute_url"] for item in jobs)}
        return Response(final, status, "text/html", application() if body is None else body)
    return fetch


def run(fetch=None, previous=None, now=NOW):
    return refresh([BOARD], previous, fetch or fake_fetch(), lambda: now, lambda _: None)


def test_accepts_exact_role_with_form_and_preserves_job_query():
    item, = run().listings
    assert item.id == public_id("greenhouse", "fixture", "421")
    assert item.verification_status == "verified"
    assert item.detail_url == URL
    assert item.final_destination == FINAL
    assert item.location == "Bengaluru, India"
    assert item.eligibility is None and item.posted_at is None


def test_board_with_unreliable_employment_labels_requires_an_internship_title():
    board = BOARD.model_copy(update={"internship_title_required": True})
    mislabeled = {
        **RAW, "id": 422, "absolute_url": URL.replace("421", "422"),
        "title": "Operations Executive", "metadata": [{"name": "Employment Type", "value": "Intern"}],
    }
    snapshot = refresh([board], None, fake_fetch(jobs=(RAW, mislabeled)), lambda: NOW, lambda _: None)

    assert [item.title for item in snapshot.listings] == [TITLE]
    assert snapshot.sources[0].accepted == snapshot.sources[0].candidates == 1
    assert snapshot.sources[0].rejections == {"internship title required for this board": 1}


@pytest.mark.parametrize("final", [
    "https://job-boards.greenhouse.io/fixture",
    "https://job-boards.greenhouse.io/fixture/jobs/422",
    "https://job-boards.greenhouse.io/other-board/jobs/421",
    "https://job-boards.greenhouse.io/fixture/jobs/421?gh_jid=422",
    "https://job-boards.greenhouse.io/fixture/jobs/421?gh_jid=",
])
def test_rejects_generic_redirect_and_wrong_posting(final):
    snapshot = run(fake_fetch(final=final))
    assert not snapshot.listings
    assert snapshot.sources[0].rejections == {"application redirected away from the exact posting": 1}


def test_expired_deadline_and_http_200_closure():
    previous = run()
    expired = {**RAW, "application_deadline": (NOW - timedelta(seconds=1)).isoformat()}
    result = run(fake_fetch(jobs=(expired,)), previous)
    assert result.listings[0].application_status == "closed"
    assert result.sources[0].rejections == {"employer deadline passed": 1}

    body = b"<main><h1>This job is no longer available.</h1></main>" + application()
    result = run(fake_fetch(body=body), previous)
    assert result.listings[0].application_status == "closed"
    assert result.listings[0].last_verified_at == NOW


def test_rejects_wrong_title_or_missing_form():
    assert not run(fake_fetch(body=application("Another Internship"))).listings
    snapshot = run(fake_fetch(body=b"<h1>Data Science Intern</h1><a href='/fixture'>Apply</a>"))
    assert not snapshot.listings


def test_rejects_mock_and_keeps_legacy_connectors_disabled():
    mock = {**RAW, "is_mock": True}
    result = run(fake_fetch(jobs=(mock,)))
    assert result.sources[0].rejections == {"fixture or fallback record": 1}
    assert not result.listings
    assert not InternshipScheduler(None, None).connectors  # type: ignore[arg-type]


def test_repeat_updates_identity_and_keeps_first_seen():
    previous = run()
    now = NOW + timedelta(hours=24)
    new_url = URL + "&source=campus"
    raw = {**RAW, "absolute_url": new_url, "title": "Data Science Summer Intern"}
    result = run(fake_fetch(jobs=(raw,), final=new_url, body=application(raw["title"])), previous, now)
    item, = result.listings
    assert item.id == previous.listings[0].id
    assert item.title == raw["title"]
    assert item.first_seen_at == NOW
    assert item.last_seen_at == item.last_verified_at == now


def test_failed_or_partial_board_fetch_produces_no_new_listings_and_does_not_close():
    previous = run()
    other = BOARD.model_copy(update={"board": "other"})
    new_time = NOW + timedelta(hours=49)

    def fetch(url, hosts):
        if url == other.feed_url:
            return Response(url, 200, "application/json", b'{"jobs":[],"meta":{"total":0}}')
        return fake_fetch(jobs=(), total=1)(url, hosts)

    result = refresh([BOARD, other], previous, fetch, lambda: new_time, lambda _: None)
    assert result.sources[0].outcome == "error"
    assert result.sources[0].fetched == result.sources[0].accepted == 0
    assert result.sources[0].last_success_at == NOW
    assert result.listings == previous.listings
    assert run(fake_fetch(jobs=()), previous, new_time).listings[0].application_status == "closed"


def test_rate_limit_keeps_prior_verification_timestamp():
    new_time = NOW + timedelta(hours=49)
    snapshot = run(fake_fetch(status=429), run(), new_time)
    item, = snapshot.listings
    assert item.last_check_outcome == "inconclusive"
    assert item.last_verified_at == NOW
    assert item.last_seen_at == new_time


def test_atomic_publication_keeps_previous_file_on_failure(tmp_path, monkeypatch):
    filename = tmp_path / "internships.json"
    snapshot = run()
    publish(filename, snapshot)
    original = filename.read_bytes()
    assert read_snapshot(filename) == snapshot

    def fail(*args):
        raise OSError("simulated replace failure")

    monkeypatch.setattr("app.services.public_snapshot.os.replace", fail)
    with pytest.raises(OSError):
        publish(filename, snapshot)
    assert filename.read_bytes() == original
    assert list(tmp_path.iterdir()) == [filename]


def test_total_source_failure_does_not_publish(tmp_path, monkeypatch, capsys):
    def fail(*args):
        raise RequestFailed("feed HTTP 429")

    filename = tmp_path / "internships.json"
    publish(filename, run())
    original = filename.read_bytes()
    monkeypatch.setattr("sys.argv", ["public_snapshot", "--snapshot", str(filename)])
    monkeypatch.setattr("app.services.public_snapshot.load_boards", lambda: [BOARD])
    real_refresh = refresh
    monkeypatch.setattr("app.services.public_snapshot.refresh", lambda boards, previous: real_refresh(boards, previous, fail))
    assert main() == 1
    assert filename.read_bytes() == original
    assert "feed HTTP 429" in capsys.readouterr().out


def test_fetch_rejects_private_dns_and_unapproved_redirect(monkeypatch):
    monkeypatch.setattr(public_http.socket, "getaddrinfo", lambda *a, **k: [(2, 1, 6, "", ("127.0.0.1", 443))])
    with pytest.raises(UnsafeDestination):
        public_http.get(URL, frozenset({"boards.greenhouse.io"}))


def test_lever_uses_structured_internship_type_and_preserves_location_country():
    board = BOARD.model_copy(update={"provider": "lever"})
    posting_id = "962446a6-f8fc-4834-9af0-63d0305bd443"
    detail = f"https://jobs.lever.co/fixture/{posting_id}"
    apply = detail + "/apply?source=campus"
    raw = {
        "id": posting_id, "text": "Early Careers Placement",
        "categories": {"commitment": "Intern", "location": "Pune"},
        "country": "in", "workplaceType": "remote", "hostedUrl": detail, "applyUrl": apply,
    }

    def fetch(url, hosts):
        if url.startswith(board.feed_url):
            return Response(url, 200, "application/json", json.dumps([raw]).encode())
        return Response(url, 200, "text/html", application(raw["text"]))

    result = refresh([board], None, fetch, lambda: NOW, lambda _: None)
    job, = result.listings
    assert (job.detail_url, job.final_destination) == (detail, apply)
    assert (job.location, job.country, job.work_mode) == ("Pune", "IN", "Remote")
    assert job.eligibility is None


def test_ashby_requires_exact_open_posting_state():
    board = BOARD.model_copy(update={"provider": "ashby"})
    posting_id = "962446a6-f8fc-4834-9af0-63d0305bd443"
    detail = f"https://jobs.ashbyhq.com/fixture/{posting_id}"
    raw = {
        "title": TITLE, "jobUrl": detail, "applyUrl": detail + "/application", "isListed": True,
        "employmentType": "FullTime", "location": "London",
    }
    state = {
        "organization": {"hostedJobsPageSlug": "fixture", "isDemoOrg": False, "timezone": "Europe/London"},
        "maintenanceMode": False,
        "posting": {
            "id": posting_id, "title": TITLE, "isListed": True, "isConfidential": False,
            "__typename": "JobPostingDetails", "applicationDeadline": "2026-12-15",
        },
    }

    def fetch(url, hosts):
        if url.startswith(board.feed_url):
            return Response(url, 200, "application/json", json.dumps({"jobs": [raw]}).encode())
        return Response(url, 200, "text/html", f"<script>window.__appData = {json.dumps(state)}</script>".encode())

    job, = refresh([board], None, fetch, lambda: NOW, lambda _: None).listings
    assert job.final_destination == raw["applyUrl"]
    assert job.deadline.isoformat() == "2026-12-16T00:00:00+00:00"
    assert job.deadline_date.isoformat() == "2026-12-15"
    state["posting"]["id"] = "ff2446a6-f8fc-4834-9af0-63d0305bd443"
    assert not refresh([board], None, fetch, lambda: NOW, lambda _: None).listings
    assert application_deadline("2026-12-15")[0].isoformat() == "2026-12-15T10:00:00+00:00"
    timed, calendar_day = application_deadline("2026-12-15T17:00:00+05:30")
    assert timed is not None and timed.isoformat() == "2026-12-15T17:00:00+05:30"
    assert calendar_day is None


def test_fetch_rechecks_every_redirect(monkeypatch):
    class Redirect:
        status = 302

        def getheader(self, name):
            return "https://127.0.0.1/private"

    class Connection:
        def __init__(self, host, timeout):
            assert host == "boards.greenhouse.io"

        def request(self, *args, **kwargs):
            pass

        def getresponse(self):
            return Redirect()

        def close(self):
            pass

    monkeypatch.setattr(public_http, "PublicHTTPSConnection", Connection)
    with pytest.raises(UnsafeDestination):
        public_http.get(URL, frozenset({"boards.greenhouse.io"}))
