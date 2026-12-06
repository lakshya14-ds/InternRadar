# InternRadar agent guide

InternRadar V2 is a public discovery site for students, maintained by a solo student developer. Help students find real internships and programs with direct links to the official application. Treat India as an initial audience and include international and remote opportunities where the source supports them.

## V2 launch scope

- Plan for ₹0 in recurring costs. Use free tiers within their limits and flag any proposed paid dependency before adding it. The first release should work without a placement cell, paid data feeds, or an AI API.
- Keep the public feed and shareable detail pages accessible without sign-in. Give internships, research programs, fellowships, and open source programs distinct labels. For recurring programs, track each application round and distinguish upcoming, open, and closed rounds.
- Start with a small set of documented employer feeds and manually reviewed program pages. Maintain a source registry with the official URL, source type, check cadence, and last successful check. Expand based on the number of usable openings and the effort required to maintain each source.
- The first public feed can use a validated JSON snapshot built by a scheduled Python job and served by the existing Next.js site. Publish a replacement only after the checks pass. Keep the last good snapshot and suppress Apply when the listing passes its verification window or deadline.
- Measure student visits, outbound application clicks, and reports of broken links using minimal data. Treat outbound clicks as interest. Record completed applications and outcomes separately if students choose to provide them.

## Repository map

- `internradar-frontend/`: Next.js 15, React 19, TypeScript, Tailwind, NextAuth, TanStack Query. App routes are in `src/app`; API client is `src/lib/api.ts`; shared listing types are in `src/types/index.ts`.
- `internradar-backend/`: FastAPI, Python, MongoDB/Motor. Connectors live in `app/connectors`, ingestion in `app/services/internship_service.py`, URL checks in `app/utils/validation.py`, scheduling in `app/scheduler`, search in `app/search`, routes in `app/routers`, and tests in `tests/`.
- `internradar-backend/app/config/sources.yaml`: configured manual sources. Treat it as source configuration, not proof that a source is active or trustworthy.
- Root and backend `README.md` files describe current intent but may lag behind code. Check implementation and tests before relying on their claims.

## Data integrity rules

1. Never publish mock, fixture, seeded, inferred, or fallback jobs to the production collection. A source failure must produce zero new listings and an observable connector error. Keep fixtures only in tests or a clearly isolated demo environment.
2. A published listing needs an official link to the specific posting or program round. An open listing needs an official application route for that opportunity. Reject company homepages, general careers pages, search results, login-only destinations with no posting context, and aggregator homepages as apply links. Do not invent IDs, URLs, dates, stipends, eligibility, or organization names.
3. Prefer an employer's published ATS feed, a program organizer's official pages, or a permitted partner feed. Preserve the source posting or round ID, employer or organizer, raw source URL, canonical detail URL, final destination, retrieval time, and validation evidence. Respect source terms, robots policies where applicable, rate limits, and access controls. Never bypass a CAPTCHA or authentication wall.
4. Validate URL scheme and destination safely before fetching: permit only HTTP(S), block private/internal IP ranges and unsafe redirects, cap redirect count, response size, and timeouts. Verify that the final page is the same specific opening, ideally against the source feed or posting ID. A 200 response alone does not prove an active job. Do not discard a posting solely because generic text such as `404` appears elsewhere in the HTML.
5. Track verification and application status separately. Store `first_seen_at`, `last_seen_at`, `last_verified_at`, the evidence or reason, and `closed_at` when available. Recheck existing opportunities and retire expired listings from the open feed. Count an absence toward closure only after a successful, complete source fetch. Treat failed fetches as unknown and let verification expire if failures continue.
6. Keep source-provided `posted_at` distinct from `first_seen_at`. Unknown posting dates stay unknown. Do not turn scrape time into posting time or display an unsupported “new” badge.
7. Use stable provider ID plus employer board as the primary identity, and a separate cross-source duplicate group. Do not use mutable URLs as the only identity key. Changes in URL or title must update the same posting where the provider ID is stable.
8. Track work location and mode separately from applicant eligibility. Use source evidence for eligible countries, citizenship or residency, work authorization, study level, compensation and currency, and deadlines. Remote does not establish worldwide eligibility. Preserve unknown values and show eligibility as unknown when the source is silent. Route ambiguous cases to review.
9. Show “verified” only when an active job-specific destination was actually checked recently. Show a match percentage only when it comes from a documented, tested scoring method and explain what it means. Never use random values, unsupported testimonials, or unverified company affiliation claims.

## Engineering workflow

- Inspect `git status` before editing. Preserve existing user changes; do not overwrite or clean them to make a task easier. Use `codex/` for new branches unless the user requests a different prefix.
- Make the smallest coherent change and update API types, migrations, UI states, documentation, and relevant tests together. Add regression fixtures for broken links, redirects, expired roles, duplicate postings, and source failures when working on ingestion.
- Separate API serving from background ingestion in production. One deployment should not start a crawler per API worker. Use one scheduled worker or queue with idempotent jobs, bounded concurrency, retries with backoff, and per-source health metrics.
- Protect administrative and mutation endpoints with server-side authorization and rate limits. Treat user-supplied discovery URLs and redirects as SSRF risks. Keep credentials in environment variables; never commit them or print them in logs.
- Prefer public, shareable read-only listing pages. Require login only for personal actions such as saving, alerts, and application tracking. Provide loading, empty, error, and stale-link states on mobile and desktop.
- Start with filters and transparent matching from stated preferences and source fields. Any later AI feature should extract or explain with source evidence and allow human review. Do not let generated text or an opaque score mark an unverified opportunity as real or eligible.

## Local checks

- Backend: from `internradar-backend`, install `requirements.txt`, then run `python -m pytest tests -q` and `python -m pyright` if available. Target `tests/` because `scratch/` contains exploratory scripts named `test_*.py` that pytest would otherwise collect. Use test fixtures and mocks; routine tests must not depend on live ATS sites or production MongoDB.
- Frontend: from `internradar-frontend`, run `npm ci`, `npx tsc --noEmit`, and `npm run build` when the environment permits. Check actual `package.json` scripts before using a lint command.
- For connector changes, manually inspect a small sample of final URLs and record the source posting ID, HTTP result, final destination, and active/closed evidence. Never report a live source as verified from unit tests alone.
- In handoff notes, state what changed, which checks ran, what could not be verified, and any live-data risk.
