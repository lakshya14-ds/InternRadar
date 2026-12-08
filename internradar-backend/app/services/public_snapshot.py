"""Build and verify the public snapshot independently of the legacy database."""

import argparse
import hashlib
import json
import os
import re
import sys
from collections import Counter
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Literal
from urllib.parse import urlsplit

from pydantic import AwareDatetime, Field, model_validator

from app.connectors.first_party import (
    configured_board, hub_posting_links, normalize_link, verify_first_party,
)
from app.connectors.public_boards import (
    Board, Posting, Provider, PublicModel, fetch_board, india_eligibility, load_boards,
    normalize, posting_route,
)
from app.connectors.wwr_rss import (
    BROWSE_URL as WWR_BROWSE_URL, WWR_FEED_URL, WwrResult,
    listing_slug as wwr_listing_slug, refresh_wwr,
)
from app.utils.posting_verification import Verification, normalized, verify
from app.utils.public_http import MAX_BYTES, RequestFailed, get

DEFAULT_SNAPSHOT = Path(__file__).resolve().parents[3] / "internradar-frontend/data/internships.json"
PUBLIC_ID = r"^[a-f0-9]{32}$"
WWR_SOURCE = ("weworkremotely", "weworkremotely")


def public_id(provider: Provider, board: str, posting_id: str) -> str:
    identity = f"{provider}:{board}:{posting_id}"
    return hashlib.sha256(identity.encode()).hexdigest()[:32]


class Listing(Posting):
    id: str = Field(pattern=PUBLIC_ID)
    duplicate_group: str = Field(pattern=PUBLIC_ID)
    provider: Provider
    board: str
    employer: str
    source_url: str
    final_destination: str
    posting_url: str | None = None
    application_status: Literal["open", "closed"]
    verification_status: Literal["verified", "unverified"]
    evidence: str
    last_check_outcome: Literal["verified", "rejected", "inconclusive", "closed"]
    last_checked_at: AwareDatetime
    first_seen_at: AwareDatetime
    last_seen_at: AwareDatetime
    last_verified_at: AwareDatetime
    closed_at: AwareDatetime | None = None

    @model_validator(mode="after")
    def check_identity_and_status(self):
        if self.id != public_id(self.provider, self.board, self.posting_id):
            raise ValueError("listing identity doesn't match its provider posting")
        for url in (self.detail_url, self.source_url, self.application_url, self.final_destination):
            if not posting_route(self.provider, self.board, self.posting_id, url):
                raise ValueError("listing URLs must identify the exact posting")
        if self.provider == "first-party" and (
            not self.posting_url
            or posting_route(self.provider, self.board, self.posting_id, self.posting_url) != "Detail"
        ):
            raise ValueError("first-party listings need their canonical posting link")
        if (self.discovered_via is None) != (self.attribution_url is None):
            raise ValueError("discovery credit needs both a source and a URL")
        if self.discovered_via is not None:
            if self.discovered_via != "weworkremotely":
                raise ValueError("unknown discovery source")
            if not self.attribution_url or wwr_listing_slug(self.attribution_url) is None:
                raise ValueError("attribution URL must be an exact We Work Remotely posting")
        if not self.first_seen_at <= min(self.last_seen_at, self.last_verified_at):
            raise ValueError("invalid listing chronology")
        if (self.application_status == "closed") != (self.closed_at is not None):
            raise ValueError("closed status and timestamp disagree")
        if self.application_status == "closed" and self.verification_status == "verified":
            raise ValueError("closed listings cannot have current verification")
        return self


class SourceHealth(PublicModel):
    provider: Provider
    board: str
    employer: str
    careers_url: str
    board_url: str
    feed_url: str
    cadence_hours: int
    checked_at: AwareDatetime
    last_success_at: AwareDatetime | None
    outcome: Literal["success", "error"]
    fetched: int = Field(ge=0)
    accepted: int = Field(ge=0)
    candidates: int = Field(ge=0, default=0)
    rejections: dict[str, int]
    error: str | None


class Snapshot(PublicModel):
    version: Literal[1] = 1
    generated_at: AwareDatetime
    sources: list[SourceHealth]
    listings: list[Listing]

    @model_validator(mode="after")
    def check_snapshot(self):
        if len({item.id for item in self.listings}) != len(self.listings):
            raise ValueError("duplicate listing identity")
        if not any(item.outcome == "success" and (item.provider, item.board) != WWR_SOURCE for item in self.sources):
            raise ValueError("snapshot needs at least one complete source fetch")
        if len({(item.provider, item.board) for item in self.sources}) != len(self.sources):
            raise ValueError("duplicate source identity")
        if any(
            max(item.last_checked_at, item.last_seen_at, item.last_verified_at) > self.generated_at
            for item in self.listings
        ):
            raise ValueError("listing timestamps are later than the snapshot")
        return self


def update_previous(previous: Listing, result: Verification, now: datetime, seen: bool, job: Posting | None = None) -> Listing:
    closed = result.outcome == "closed" or previous.application_status == "closed"
    changed = job and (job.application_url, job.detail_url) != (previous.application_url, previous.detail_url)
    deadline_source = result if result.deadline else job if job and job.deadline else previous
    return previous.model_copy(update={
        "last_seen_at": now if seen else previous.last_seen_at,
        "last_checked_at": now,
        "last_check_outcome": result.outcome,
        "evidence": result.evidence,
        "deadline": deadline_source.deadline,
        "deadline_date": deadline_source.deadline_date,
        "application_status": "closed" if closed else "open",
        "verification_status": (
            previous.verification_status if not closed and not changed and result.outcome == "inconclusive"
            else "unverified"
        ),
        "closed_at": (previous.closed_at or now) if closed else None,
    })


def refresh_first_party_board(board: Board, listings: dict, last_success: dict, fetch, clock, audit) -> SourceHealth:
    """Re-verify reviewed first-party listings; never create listings."""
    rejections: Counter[str] = Counter()
    accepted = 0
    fetched = 0
    error = None
    if not configured_board(board):
        error = "first-party board has no reviewed host rules"
        hub_links: set[str] = set()
    else:
        try:
            hub_links = hub_posting_links(board, fetch)
        except (RequestFailed, ValueError, AttributeError, TypeError) as failure:
            error = str(failure) if isinstance(failure, RequestFailed) else "malformed hub response"
            hub_links = set()
    candidates = 0
    if error is None:
        checked = clock()
        fetched = len(hub_links)
        last_success[board.key] = checked
        known = {key: item for key, item in listings.items() if (item.provider, item.board) == board.key}
        known_urls = {normalize_link(item.detail_url) for item in known.values()}
        hub_urls = {normalize_link(link) for link in hub_links}
        for key, item in known.items():
            if normalize_link(item.detail_url) not in hub_urls:
                listings[key] = update_previous(
                    item, Verification("closed", "absent from a complete hub fetch"), checked, False,
                )
                continue
            candidates += 1
            result = (Verification("closed", "employer deadline passed")
                      if item.deadline and item.deadline <= clock() else verify_first_party(board, item, fetch))
            now = clock()
            if result.outcome != "verified" or not result.final_url:
                rejections[result.evidence] += 1
                updated = update_previous(item, result, now, True)
                if urlsplit(item.final_destination).hostname == "forms.gle":
                    # A legacy short link was never checked as a public form.
                    updated = updated.model_copy(update={"verification_status": "unverified"})
                listings[key] = updated
                continue
            accepted += 1
            listings[key] = item.model_copy(update={
                "last_seen_at": checked,
                "last_checked_at": now,
                "last_check_outcome": "verified",
                "evidence": result.evidence,
                "final_destination": result.final_url,
                "application_status": "open",
                "verification_status": "verified",
                "last_verified_at": now,
                "closed_at": None,
            })
            audit(f"  {item.posting_id} HTTP {result.http_status} {result.final_url} ({result.evidence})")
        fresh = sorted(link for link in hub_links if normalize_link(link) not in known_urls)
        if fresh:
            rejections["awaiting manual review"] += len(fresh)
            for link in fresh:
                audit(f"  unreviewed first-party posting (not published): {link}")
    report = SourceHealth(
        **board.model_dump(), feed_url=board.feed_url, checked_at=clock(),
        last_success_at=last_success.get(board.key),
        outcome="error" if error else "success", fetched=fetched, accepted=accepted,
        candidates=candidates,
        rejections=dict(rejections), error=error,
    )
    audit(
        f"{board.provider}/{board.board}: {report.outcome}, fetched={fetched}, "
        f"candidates={report.candidates}, accepted={accepted}, "
        f"rejected={json.dumps(report.rejections, sort_keys=True)}"
        + (f", error={error}" if error else "")
    )
    return report


def refresh(boards: list[Board], previous: Snapshot | None, fetch=get, clock=lambda: datetime.now(UTC), audit=print) -> Snapshot:
    listings = {item.id: item for item in previous.listings} if previous else {}
    last_success = {(item.provider, item.board): item.last_success_at for item in previous.sources} if previous else {}
    health = []
    registry = {board.key for board in boards}

    for key, item in list(listings.items()):
        if (item.provider, item.board) not in registry:
            listings[key] = update_previous(item, Verification("rejected", "board is no longer reviewed"), clock(), False)

    for board in boards:
        if board.provider == "first-party":
            health.append(refresh_first_party_board(board, listings, last_success, fetch, clock, audit))
            continue
        rejections: Counter[str] = Counter()
        accepted = 0
        fetched = 0
        error = None
        try:
            jobs = fetch_board(board, fetch)
            # Parse the full response before changing any listings from this source.
            normalized_jobs = {key: normalize(board, key, raw) for key, raw in jobs.items()}
        except (RequestFailed, ValueError, AttributeError, TypeError) as failure:
            error = str(failure) if isinstance(failure, RequestFailed) else "malformed board response"
        else:
            checked = clock()
            fetched = len(jobs)
            last_success[board.key] = checked
            for key, item in list(listings.items()):
                if (item.provider, item.board) == board.key and item.posting_id not in jobs:
                    listings[key] = update_previous(item, Verification("closed", "absent from a complete board fetch"), checked, False)

            for posting_id, (job, reason) in normalized_jobs.items():
                key = public_id(board.provider, board.board, posting_id)
                old = listings.get(key)
                if job is None:
                    rejections[reason] += 1
                    if old:
                        listings[key] = update_previous(old, Verification("rejected", reason), checked, True)
                    continue

                if job.deadline and job.deadline <= clock():
                    result = Verification("closed", "employer deadline passed")
                else:
                    result = verify(board, job, fetch)
                    effective_deadline = result.deadline or job.deadline
                    if effective_deadline and effective_deadline <= clock():
                        result = Verification(
                            "closed", "employer deadline passed", deadline=effective_deadline,
                            deadline_date=result.deadline_date if result.deadline else job.deadline_date,
                        )
                now = clock()
                if result.outcome != "verified":
                    rejections[result.evidence] += 1
                    if old:
                        listings[key] = update_previous(old, result, now, True, job)
                    continue

                accepted += 1
                duplicate_key = "\x1f".join(normalized(value) for value in (
                    board.employer, job.title, job.location or "",
                ))
                eligibility = result.eligibility or job.eligibility
                listings[key] = Listing(
                    **job.model_copy(update={
                        "deadline": result.deadline or job.deadline,
                        "deadline_date": result.deadline_date if result.deadline else job.deadline_date,
                        "compensation": result.compensation or job.compensation,
                        "eligibility": eligibility,
                        "stipend": result.stipend or job.stipend,
                        "discovered_via": old.discovered_via if old else None,
                        "attribution_url": old.attribution_url if old else None,
                        "india_eligible": india_eligibility(eligibility),
                    }).model_dump(),
                    id=key,
                    duplicate_group=hashlib.sha256(duplicate_key.encode()).hexdigest()[:32],
                    provider=board.provider,
                    board=board.board,
                    employer=board.employer,
                    source_url=job.detail_url,
                    final_destination=result.final_url,
                    application_status="open",
                    verification_status="verified",
                    evidence=result.evidence,
                    last_check_outcome="verified",
                    last_checked_at=now,
                    first_seen_at=old.first_seen_at if old else checked,
                    last_seen_at=checked,
                    last_verified_at=now,
                )
                audit(f"  {posting_id} HTTP {result.http_status} {result.final_url} ({result.evidence})")

        candidates = sum(1 for job, _ in normalized_jobs.values() if job is not None) if not error else 0
        report = SourceHealth(
            **board.model_dump(), feed_url=board.feed_url, checked_at=clock(),
            last_success_at=last_success.get(board.key),
            outcome="error" if error else "success", fetched=fetched, accepted=accepted,
            candidates=candidates, rejections=dict(rejections), error=error,
        )
        health.append(report)
        audit(
            f"{board.provider}/{board.board}: {report.outcome}, fetched={fetched}, "
            f"candidates={candidates}, accepted={accepted}, "
            f"rejected={json.dumps(report.rejections, sort_keys=True)}"
            + (f", error={error}" if error else "")
        )

    if not any(item.outcome == "success" for item in health):
        raise RequestFailed("all board fetches failed; retaining the previous snapshot")

    try:
        wwr = refresh_wwr(boards, listings, public_id, fetch, audit)
    except Exception as failure:  # discovery must never fail the employer refresh
        wwr = WwrResult(error=f"internal error: {type(failure).__name__}")
    for listing_id, attribution in wwr.attributions.items():
        target = listings.get(listing_id)
        if target is not None:
            listings[listing_id] = target.model_copy(update={
                "discovered_via": "weworkremotely", "attribution_url": attribution,
            })
    wwr_checked = clock()
    if wwr.error is None:
        last_success[WWR_SOURCE] = wwr_checked
    health.append(SourceHealth(
        provider="weworkremotely", board="weworkremotely", employer="We Work Remotely",
        careers_url=WWR_BROWSE_URL, board_url="https://weworkremotely.com/remote-jobs",
        feed_url=WWR_FEED_URL, cadence_hours=24, checked_at=wwr_checked,
        last_success_at=last_success.get(WWR_SOURCE),
        outcome="error" if wwr.error else "success", fetched=wwr.fetched,
        accepted=wwr.accepted, candidates=wwr.candidates,
        rejections=dict(wwr.rejections), error=wwr.error,
    ))
    audit(
        f"weworkremotely: {health[-1].outcome}, fetched={wwr.fetched}, "
        f"candidates={wwr.candidates}, accepted={wwr.accepted}, "
        f"rejected={json.dumps(dict(wwr.rejections), sort_keys=True)}"
        + (f", error={wwr.error}" if wwr.error else "")
    )

    # Listings are keyed by verified requisition identity (provider, board,
    # posting ID), so the same canonical employer posting can never appear
    # twice however it was discovered. Distinct requisitions stay separate.
    return Snapshot(
        generated_at=clock(), sources=health,
        listings=sorted(listings.values(), key=lambda item: item.id),
    )


def read_snapshot(path: Path) -> Snapshot | None:
    if not path.exists():
        return None
    with path.open("rb") as handle:
        payload = handle.read(MAX_BYTES + 1)
    if len(payload) > MAX_BYTES:
        raise ValueError("snapshot exceeded the size limit")
    return Snapshot.model_validate_json(payload)


def publish(path: Path, snapshot: Snapshot) -> None:
    payload = snapshot.model_dump_json(indent=2).encode() + b"\n"
    if len(payload) > MAX_BYTES:
        raise ValueError("new snapshot exceeded the size limit")
    Snapshot.model_validate_json(payload)
    temp_path = None
    try:
        with NamedTemporaryFile(dir=path.parent, prefix=f".{path.name}.", delete=False) as handle:
            temp_path = Path(handle.name)
            handle.write(payload)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp_path, path)
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)


@contextmanager
def publication_lock(path: Path):
    # OS locks are released on exit or a crash. Keep the lock file beside the snapshot.
    with path.with_suffix(path.suffix + ".lock").open("a+b") as handle:
        if os.name == "nt":
            import msvcrt

            handle.seek(0)
            msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


INDIA_WORK_LOCATION = re.compile(
    r"\b(?:india|bengaluru|bangalore|chennai|gurugram|gurgaon|hyderabad|mumbai|noida|pune|"
    r"delhi ncr|new delhi|ahmedabad|kolkata|karnataka|haryana|uttar pradesh|maharashtra|"
    r"tamil ?nadu|telangana)\b",
    re.I,
)


def works_in_india(listing: Listing) -> bool:
    country = (listing.country or "").casefold()
    location = listing.location or ""
    return country in {"in", "ind", "india"} or bool(
        re.search(r"\bindia\b", location, re.I) or (not country and INDIA_WORK_LOCATION.search(location))
    )


def eligibility_counts(snapshot: Snapshot, now: datetime) -> dict[str, int]:
    current = [
        item for item in snapshot.listings
        if item.application_status == "open"
        and item.verification_status == "verified"
        and (item.provider != "first-party" or urlsplit(item.final_destination).hostname == "docs.google.com")
        and timedelta(0) <= now - item.last_verified_at < timedelta(hours=48)
        and (item.deadline is None or item.deadline > now)
    ]
    return {
        "open_verified": len(current),
        "india_work_location": sum(works_in_india(item) for item in current),
        "india_eligible": sum(item.india_eligible is True for item in current),
        "eligibility_unknown": sum(item.india_eligible is None for item in current),
    }


def merge_reviewed_baseline(previous: Snapshot | None, reviewed: Snapshot) -> Snapshot:
    """Carry checked-in manual reviews forward when a workflow restores cached data."""
    if previous is None:
        return reviewed
    listings = {item.id: item for item in previous.listings}
    for item in reviewed.listings:
        if item.provider != "first-party":
            continue
        cached = listings.get(item.id)
        if cached is None or item.last_checked_at > cached.last_checked_at:
            listings[item.id] = item
    return previous.model_copy(update={
        "generated_at": max(previous.generated_at, reviewed.generated_at),
        "listings": list(listings.values()),
    })


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", type=Path, default=DEFAULT_SNAPSHOT)
    parser.add_argument("--reviewed-baseline", type=Path, help="carry manual reviews forward from a checked-in snapshot")
    parser.add_argument("--audit", action="store_true", help="check live boards without writing the snapshot")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--metrics", action="store_true", help="count currently usable opportunities in the local snapshot")
    mode.add_argument("--check", action="store_true", help="validate the existing snapshot without network requests")
    args = parser.parse_args()
    try:
        if args.check or args.metrics:
            snapshot = read_snapshot(args.snapshot)
            if snapshot is None:
                raise ValueError("snapshot does not exist")
            if args.metrics:
                print(eligibility_counts(snapshot, datetime.now(UTC)))
            else:
                print(f"Valid snapshot with {len(snapshot.listings)} listings")
        elif args.audit:
            refresh(load_boards(), read_snapshot(args.snapshot))
        else:
            args.snapshot.parent.mkdir(parents=True, exist_ok=True)
            with publication_lock(args.snapshot):
                previous = read_snapshot(args.snapshot)
                if args.reviewed_baseline:
                    reviewed = read_snapshot(args.reviewed_baseline)
                    if reviewed is None:
                        raise ValueError("reviewed baseline does not exist")
                    previous = merge_reviewed_baseline(previous, reviewed)
                snapshot = refresh(load_boards(), previous)
                publish(args.snapshot, snapshot)
            print(f"Published {len(snapshot.listings)} listings to {args.snapshot.name}")
            if previous:
                print(f"Previous counts at refresh: {eligibility_counts(previous, previous.generated_at)}")
            print(f"Current counts at refresh: {eligibility_counts(snapshot, snapshot.generated_at)}")
    except (OSError, RequestFailed, ValueError) as error:
        print(f"Snapshot refresh failed ({type(error).__name__})", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
