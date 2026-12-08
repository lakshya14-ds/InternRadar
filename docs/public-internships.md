# InternRadar V2 public internships

Students can browse `/internships` and open a shareable detail page without signing in. The Apply link rechecks the listing’s freshness on every request and redirects to the exact verified employer destination. The public results and detail pages use the same JSON snapshot. Running them requires Next.js and no database, credentials, paid data or AI service.

## Reviewed employer boards

| Employer | Provider | Ownership evidence | Refresh cadence |
| --- | --- | --- | --- |
| Figma | Greenhouse | The Early Career openings on [Figma Careers](https://www.figma.com/careers/) link to `boards.greenhouse.io/figma/jobs/…`. | Daily |
| Paytm | Lever | “View All Roles” on [Paytm Careers](https://paytm.com/careers/) links to `jobs.lever.co/paytm`. | Daily |
| Ramp | Ashby | Open roles on [Ramp Careers](https://ramp.com/careers) link to `jobs.ashbyhq.com/ramp/…`. | Daily |
| Robinhood | Greenhouse | [Robinhood Careers](https://careers.robinhood.com/) loads its openings from `api.greenhouse.io/v1/boards/robinhood/jobs`. | Daily |
| Notion | Ashby | [Notion Careers](https://www.notion.so/careers) links its openings to `jobs.ashbyhq.com/notion/…`. | Daily |
| Enterpret | Greenhouse | [Enterpret Careers](https://www.enterpret.com/careers) embeds the Greenhouse board with `for=enterpret`. | Daily |
| HackerRank | Greenhouse | [HackerRank Careers](https://www.hackerrank.com/careers/home) loads the `hackerrank` board and links to its exact Greenhouse application pages. | Daily |
| Wayground | Lever | [Wayground Careers](https://wayground.com/home/careers) links to its `Wayground` Lever board. | Daily |
| Instawork | Greenhouse | [Instawork Careers](https://www.instawork.com/careers) sets its Greenhouse board token to `instawork`. | Daily |
| Konovo | Greenhouse | [Konovo Careers](https://konovo.com/careers/) embeds the Greenhouse board with `for=konovo`. | Daily |
| Zinnov | Greenhouse | [Zinnov Explore Opportunities](https://zinnov.com/careers/explore-opportunities/) links directly to its `zinnov` Greenhouse postings. | Daily |
| Composio | Ashby | The Careers link on [Composio’s website](https://composio.dev/) points to its `composio` Ashby board. | Daily |

The registry is in `internradar-backend/app/config/public_boards.json`. The snapshot records each board’s official URLs, most recent successful feed fetch, latest outcome and rejection counts. The Python command prints each accepted posting ID, HTTP status, final URL and verification evidence. Review source permissions and official ownership before adding another board.

## Reviewed first-party sources

| Organization | Postings | Ownership evidence | Refresh cadence |
| --- | --- | --- | --- |
| Pratham Education Foundation | Pratham internship hub | The [Work with Us](https://www.pratham.org/get-involved/job-opportunities/) page links to the [internships hub](https://www.pratham.org/get-involved/internships/), whose Open Internships section lists each role. | Daily recheck |

First-party records enter the snapshot only through manual review with
recorded evidence. The scheduled refresh never creates them: it re-verifies
known postings against the organizer hub and marks absent postings closed.
Apply destinations stay limited to the reviewed hosts for that board, and each
listing keeps its canonical posting link. Full method and per-source evidence
are in `docs/source-expansion-audit.md`.

Boards that serve postings only from first-party URLs without reviewed host
rules (Stripe, Databricks, Coinbase, Airbnb, Pinterest, MongoDB) stay out:
their pages do not expose the same server-side application evidence the
snapshot requires.

## Discovery platforms

- **We Work Remotely:** the refresh reads the documented public feed at `https://weworkremotely.com/remote-jobs.rss` (bounded size, 300-item cap, no DOCTYPE/entities) and matches explicit internship items to verified employer-board postings. Matches gain a “Discovered via We Work Remotely” credit; the feed never creates listings. RSS failures are inconclusive and leave existing data untouched. A rolling-feed dropout never closes a listing.
- **Himalayas:** the Next.js server queries the official search endpoint with the documented `Intern` employment type, confirms each shown job with the single-job endpoint, and renders an attributed section with **Apply via Himalayas** links to the provider’s exact `applicationLink`. Data is cached server-side for one hour, honors 429 backoffs with a browse-link fallback, and never enters the snapshot, artifacts, downloads, feeds, or `JobPosting` markup. An optional free key goes in the server-only `HIMALAYAS_API_KEY` variable, never in browser code.
- **HiringCafe, Wellfound, YC Jobs:** browse-only external links labeled **Browse on [platform]**. InternRadar makes no ingestion requests to these hosts and imports zero records from them.
- **AICTE Internship Portal:** browse-only link to the official listings page. Individual postings are JS-rendered and Apply needs a student login, so nothing is imported.
- **LFX Mentorship:** browse-only link to the official program directory. Terms are JS-rendered with per-program Apply controls, so nothing is imported until a term is verified in a browser.

Set a keyword, **Location**, **Work mode**, or **Open to applicants in India**, then choose **Search** to apply them together and update the shareable URL. The India checkbox uses explicit applicant-geography evidence, including Himalayas restrictions. Unknown applicant geography stays discoverable in the broader results. Work location and work mode are independent of applicant geography.

## Refresh and serve locally

From `internradar-backend` with Python 3.12 and public HTTPS access:

```sh
python -m pip install -r requirements.txt
python -m app.services.public_snapshot
python -m app.services.public_snapshot --check
```

Use `python -m app.services.public_snapshot --audit` to inspect the live boards without updating the snapshot. The refresh command writes `internradar-frontend/data/internships.json` only after validating the replacement. If every board fails or publication fails, the previous file is retained. A failed board leaves its prior listings and verification timestamps in place. A complete board fetch can close absent listings. Application timeouts and rate limits leave the most recent successful verification time intact. Apply disappears after 48 hours, when a source-provided deadline passes, or after a definitive failed role check.

When an employer gives only a calendar date, the page displays that date. The cutoff uses the employer’s published time zone when available and the earliest possible end of that date otherwise.

From `internradar-frontend`:

```sh
npm ci
npm run dev
```

Open [the local homepage](http://localhost:5000) and select **Browse Opportunities**. Use `INTERNRADAR_SNAPSHOT_PATH` to point an isolated local frontend test session to an alternate snapshot. The normal path serves only the employer-generated snapshot. Legacy Mongo records are excluded and remain accessible to existing account features. The former scraper trigger returns HTTP 410.

## Checks

Run `python -m pytest tests -q` in the backend. In the frontend use Node 24, then run `node --test tests/*.test.mts tests/*.test.mjs`, `npm run build`, and `npx tsc --noEmit --incremental false`. With a production build serving a valid snapshot, run `node --test tests/public-internship-http.integration.mts`. Set `INTERNRADAR_TEST_ORIGIN` to override port 5000.

## Refresh and preview deployment

Run **Refresh public internships** manually first. Set the GitHub repository variable `INTERNRADAR_DAILY_REFRESH=true` for the daily 06:55 IST refresh. The workflow validates and uploads one file, `internships.json`, in the `internradar-public-snapshot` artifact. Cache eviction can remove a previous snapshot used as the refresh baseline. Keep a previous good snapshot available as a seed.

On a separate Vercel preview project, set **Root Directory** to `internradar-frontend`, **Build Command** to `npm run build`, and **Node.js** to 24.x. The npm command invokes the archive handoff via `prebuild`.

| Preview variable | Value |
| --- | --- |
| `INTERNRADAR_GITHUB_REPOSITORY` | The repository as `owner/repo`. |
| `INTERNRADAR_GITHUB_BRANCH` | The branch used by the refresh workflow. Use the default branch for the optional deployment trigger. |
| `INTERNRADAR_SNAPSHOT_TOKEN` | A fine-grained GitHub token restricted to this repository with Actions read access. Store only in the host's secrets. |
| `INTERNRADAR_FEEDBACK_EMAIL` | Optional inbox you control. Details show a report link with the listing ID when set. |
| `HIMALAYAS_API_KEY` | Optional server-only key. Himalayas remains a separately attributed section. |

Remove `INTERNRADAR_SNAPSHOT_URL` when using GitHub artifact mode. The prebuild selects the latest successful refresh for the configured repository and branch, downloads the single-file ZIP, verifies size and checksum, applies the same schema used by the frontend, and atomically replaces the build's snapshot. Older-than-baseline, future-dated, 48-hour-old remote snapshots and provider-restricted payloads fail the build. The prior deployment continues serving and evaluates Apply expiry per request. The token goes only to GitHub's API, and the artifact download uses GitHub's temporary signed URL.

For a controlled raw HTTPS JSON endpoint, set `INTERNRADAR_SNAPSHOT_URL` instead of the repository and branch variables. The raw URL must serve the snapshot directly. The configuration-free local build uses the committed snapshot.

To activate preview automation, create a Deploy Hook on the preview project only. Add its URL as a GitHub Actions secret `INTERNRADAR_PREVIEW_DEPLOY_HOOK` and set `INTERNRADAR_AUTO_PREVIEW=true`. The trigger runs after a successful refresh on the repository's default branch and reads no code. Vercel may accept a build request that later fails. Confirm both the resulting deployment and the page's latest successful employer refresh time. Check that the host and workflow stay within the existing free allowances.

Test two sequential refreshes at the same preview URL, then a rejected artifact, before promoting the release. Keep the preview hook separate from production. For isolated local testing, the build also accepts a single-entry ZIP using a `file:` URL. Run the production server with the same `INTERNRADAR_SNAPSHOT_PATH` if overriding the output file for tests.

```sh
INTERNRADAR_SNAPSHOT_URL="file:///tmp/fresh-internships.zip" \
  INTERNRADAR_SNAPSHOT_PATH="/tmp/deployed-internships.json" npm run build
```

## Maintain programs and measure the pilot

The public catalog is in `internradar-frontend/data/programs.json`. Use stable program and round IDs and append a new reviewed round at the front of the program's history. Confirm the current cycle, official application route, eligibility, and deadlines with the organizer. Preserve the timezone on timed deadlines. Keep a date-only deadline date-only. Use `dates-not-announced` only for an organizer-confirmed round without dates. An upcoming round never becomes open automatically. Recheck open rounds weekly, update `lastCheckedAt` with the review time, and set `closed` when confirmed. Apply stops at the published cutoff or seven days after the last manual check, whichever comes first.

Run `python -m app.services.public_snapshot --metrics` in the backend to count currently verified employer openings, work locations in India, explicit India eligibility, and unknown applicant geography. The work-location count uses the published country or recognized place names in source locations. Each refresh logs comparable previous and current counts at their respective snapshot times. Run `node scripts/program-metrics.mts` from the frontend for program rounds by status. Employer counts use the employer snapshot alone. If anonymous aggregate page analytics are already enabled on the host, use its page visits. Report Apply clicks separately from completed applications and configure an owner-controlled feedback inbox to collect broken-link reports.

## Phase 3 release review

Local production builds served two separate single-entry ZIP snapshots at the same test origin. A corrupt third archive failed the npm prebuild, left the previous snapshot byte-for-byte intact, and left the second build available. The retained build rejected stale and closed Apply redirects. GitHub run selection and the signed download were exercised with simulated API responses. A credentialed Vercel preview run remains the release gate.

Signed-out browser checks covered 1280 × 850 and 375 × 812, public navigation, keyboard focus, the India filter, the empty state, browser Back, program history, exact Paytm and CERN applications, and stale or closed details. A separate local run with network access showed live Himalayas listings and attribution. Its Corcentric link matched the official API's application URL. The provider presented a browser verification challenge after navigation. Employer results render independently while the Himalayas section loads.

The reviewed snapshot on 6 December 2026 contained 49 usable employer listings, all 49 with unknown India eligibility and zero with explicit evidence. The five program entries had six rounds: two open, one upcoming, and three closed. Recompute both counts at release time and recheck any program whose manual verification is about to expire.

## Phase 4 release review

The public `/tracker` page saves employer internships and individual program rounds in the current browser. Students set their own application stage, optional follow-up date, and private note. Apply opens the official route and leaves the current stage as recorded. Saved history stays in the browser when an application closes, its link goes stale, or the posting disappears. Himalayas listings continue through their own attributed application links. The tracker uses browser storage and adds ₹0 in recurring costs. `/closing-soon` uses verified, open opportunities with an official application deadline within seven days.

### India coverage audit on 6 December 2026

| Verified employer metrics | Before, 20:13 IST | After, 20:14 IST |
| --- | ---: | ---: |
| Open internships | 49 | 52 |
| Work location in India | 9 | 12 |
| Explicit evidence applicants in India can apply | 0 | 0 |
| Applicant geography unknown | 49 | 52 |

| Reviewed board | Feed result | Application verification |
| --- | --- | --- |
| Enterpret | 16 openings, two internship candidates, two verified | HTTP 200 with exact posting and visible application form for [7847134003](https://job-boards.greenhouse.io/enterpret/jobs/7847134003) and [7723230003](https://job-boards.greenhouse.io/enterpret/jobs/7723230003). The listed work location was Bengaluru. Applicant geography was unknown. |
| Wayground | 11 openings, one internship candidate, one verified | HTTP 200 with exact posting and visible application form for [bceb284f-56bd-48a1-9c46-dec05d28dc18](https://jobs.lever.co/Wayground/bceb284f-56bd-48a1-9c46-dec05d28dc18/apply). The listed work location was Bangalore. Applicant geography was unknown. |
| HackerRank | 31 openings, two internship candidates, zero verified | HTTP 200 for [8281055](https://job-boards.greenhouse.io/hackerrank/jobs/8281055) and [8229735](https://job-boards.greenhouse.io/hackerrank/jobs/8229735). Both destinations lacked the corresponding source title. Keep both out of the feed until the application evidence agrees. |

Paytm remained the highest-yield India work-location source with nine internships, followed by Enterpret with two and Wayground with one. Robinhood had the most verified internships overall with 21. Ramp's refresh failed and its six prior listings still met the verification cutoff at the audit time.

### Review queue

- PhonePe and Juspay remain under review. Confirm a supported feed or verify the first-party application route for an exact live posting before enabling ingestion.
- Paytm Payments Services has a public Lever board. Confirm its connection from the employer’s careers site before enabling it.

### Local checks

The production build, TypeScript, snapshot validation, 156 backend tests, 23 frontend tests, and three HTTP integration tests passed. The HTTP checks covered missing, stale, and closed listings. Pyright was unavailable.

Signed-out Chromium checks used isolated test data at 1280 × 850 and 375 × 812. They covered keyboard location selection, multi-city results, automatic work mode and India filters, browser Back and Forward, tracking across reloads, idempotent saves, separate program rounds, notes and follow-ups, removal, official Apply behavior, stale or closed listings, and listings that disappeared. Closing soon displayed the source deadline offset and excluded unavailable opportunities. The tracker displayed feedback when browser storage reads or writes were blocked.

### Hosted release gate

On 6 December 2026, the repository’s public Actions history showed one dependency-graph run. The two Preview deployment records were both from 9 July 2026 on earlier commits. There was no hosted evidence for either scheduled refresh at the same preview URL or for the rejected artifact test. Private Vercel project settings and logs were unavailable in this review.

Before production activation, confirm the separate Vercel preview project and the snapshot artifact credentials and settings listed above. Use one preview URL for both refreshes, check the timestamp after each, and confirm a deliberately invalid artifact fails the new build while the prior preview still serves and enforces Apply expiry. Bring the resulting deployment and source audit to release review before configuring the production project for artifact builds and enabling the daily refresh. Provision a preview deploy hook only if automated preview deployments are desired.

## Employer board expansion on 7 December 2026

The shortlist was audited at 19:08 IST against the documented public feeds and exact application destinations. The four added boards use the existing daily refresh and require no paid service or new dependency.

| Employer | Published postings checked | Internship candidates | Verified Apply links | India work location | Example verification |
| --- | ---: | ---: | ---: | ---: | --- |
| Instawork | 53 | 8 | 8 | 8 | [4706444006](https://job-boards.greenhouse.io/instawork/jobs/4706444006), HTTP 200 with the matching job title and a visible application form. |
| Konovo | 27 | 2 | 2 | 2 | [5473954008](https://job-boards.greenhouse.io/konovo/jobs/5473954008), HTTP 200 with the matching job title and a visible application form. |
| Zinnov | 22 | 1 | 1 | 1 | [4412579009](https://job-boards.greenhouse.io/zinnov/jobs/4412579009), HTTP 200 with the matching job title and a visible application form. |
| Composio | 31 | 3 | 3 | 1 | [cceb9883-7967-45a9-8e37-ed72cec3deff](https://jobs.ashbyhq.com/composio/cceb9883-7967-45a9-8e37-ed72cec3deff/application), HTTP 200 with matching posting identity in the provider-hosted application state. |

Instawork's feed labeled four executive or associate jobs as `Intern` even though their titles and posting descriptions did not identify internships. The registry requires an internship title for that board. India applicant eligibility remained unknown for all 14 accepted listings, including the 12 with India work locations.

The full refresh completed at 19:12 IST and reverified all 14 new applications. The workspace snapshot went from 52 to 66 open verified internships and from 12 to 24 with India work locations. Explicit India applicant eligibility stayed at zero, and unknown applicant geography rose from 52 to 66. The existing Paytm feed failed during the full refresh. Its nine previously verified listings were retained within their original 48-hour verification window.

- Sarvam’s Ashby feed returned 47 postings and zero clear public internship candidates at the check.
- Cloudflare’s Greenhouse feed yielded seven verified internship applications. Its India-located internship found during discovery did not appear in the current public feed, and the audit found no source-backed India work locations among the seven.
- Sprinto and Paytm Payments Services could not be audited successfully through their Lever feeds. Their applications remain outside the snapshot pending a successful fetch and confirmed board ownership.

Local checks passed for 157 backend tests, 26 frontend tests, TypeScript, both snapshot validators, and the production build. The local production server returned the exact audited destination from all 14 new Apply routes. Pyright was unavailable.

## Source expansion on 8 December 2026

Eight official sources were audited; the full record with ownership evidence
and the review queue is in `docs/source-expansion-audit.md`. The first-party
refresh now checks Pratham's official hub, full posting, and exact application
form before updating verification. Its four reviewed records are available at
their existing detail URLs, and their forms returned HTTP 401 signed out. They
are excluded from the open feed. New source links appear in the audit for review.

NITI Aayog, SURGE, ISRO, World Bank Pioneers, and OIST have reviewed rounds in
the program catalog. LFX has an open-source program overview and an official
directory link. AICTE remains a browse link. Programs use organizer announcements
and seven-day verification expiry for open rounds. Check supporting sources for
new rounds before adding them. The IIRS March and OIST Fall 2027 records show
official information while their Apply availability requires confirmation.

The workflow preserves first-party reviews before restoring its cache and merges
them into the refresh inputs. The live schedule still depends on the repository
variable and the preview handoff configuration described above.
