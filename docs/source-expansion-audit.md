# Source expansion audit — 8 December 2026

Eight official sources were audited for education, public policy, business,
research, and open-source coverage. Audit time is 2026-12-08 UTC unless a row
says otherwise. Each source carries one outcome: verified listings or rounds,
an official browse link, or a documented review item naming the missing
evidence. India work location and explicit India applicant eligibility were
recorded separately; a location in India is never treated as eligibility
evidence.

## Results by source

| Source | Official URL | Owner | Access | Cadence | Reviewed / accepted | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| Pratham Internships | https://www.pratham.org/get-involved/internships/ | Pratham Education Foundation | Complete Open Internships section and exact signed-out application forms | Daily recheck (automated) | 5 / 0 open | 4 reviewed detail records; all four application checks returned HTTP 401 |
| NITI Aayog Internship | https://www.niti.gov.in/work-niti/opportunities | NITI Aayog, Government of India | Official page + guidelines PDF + live portal form in Chrome | Monthly windows; recheck open rounds weekly | 3 / 3 rounds | Program with open, upcoming, closed rounds |
| IIT Kanpur SURGE | https://surge.iitk.ac.in/home | Office of Outreach Activities, IIT Kanpur | Official site fetch | Recheck for 2027 call monthly | 3 / 3 rounds | Program, 2026 rounds closed |
| ISRO schemes | https://www.isro.gov.in/InternshipAndProjects.html | DoS/ISRO | Official .gov.in page fetches | Recheck centre windows monthly | 9 / 2 rounds | IIRS registration needs confirmation; VSSC INT-09 is upcoming |
| World Bank Pioneers | https://www.worldbank.org/ext/en/careers/talent-programs/wbg-pioneers | World Bank Group | Official page fetch; ATS is JS-only | Recheck in January for Spring/Summer dates | 4 / 3 rounds | Program, Fall/Winter 2026 rounds closed |
| AICTE portal | https://internship.aicte-india.org/internships | AICTE, Ministry of Education | Read-only fetch, no login attempted | Recheck quarterly | 3 / 0 | Browse link |
| OIST Research Internship | https://www.oist.jp/admissions/research-internship/apply-research-internship | OIST Graduate University | Official schedule and application instructions | Recheck announced rounds weekly | 2 / 2 rounds | Fall dates published and Apply needs confirmation; Spring closed |
| LFX Mentorship | https://mentorship.linuxfoundation.org/programs | Linux Foundation | Official docs and directory | Recheck quarterly | 2 / 0 | Open-source program overview and browse link |

## Ownership evidence

- Pratham: the reviewed careers page links to the internships hub, whose
  "Open Internships" section lists each role with its posting URL. All five
  postings carry `pratham.org` URLs and the Pratham Education Foundation
  byline.
- NITI Aayog: the opportunities page publishes the monthly window rule and a
  VISIT link to the `workforindia.niti.gov.in` Internship Management System,
  whose live application form was rendered in Chrome. The guidelines PDF is
  served from `niti.gov.in`.
- SURGE: the site identifies SURGE as an IIT Kanpur program run with the
  Office of Outreach Activities, with the 2026 schedule, results, and named
  awardees published.
- ISRO: the scheme page title is "DoS/ISRO INTERNSHIP & STUDENT PROJECT
  TRAINEE SCHEMEs" on `isro.gov.in`; centre portals are official
  `*.gov.in` hosts linked from the scheme and centre pages.
- World Bank Pioneers: the program page plus the official DIME and ICSID
  posting pages name the Fall/Winter 2026 requisitions, windows, and the
  August 12, 2026 (11:59pm UTC) deadline.
- AICTE: the portal homepage carries "Government of India · Ministry of
  Education" branding with outbound links to `aicte-india.org` and
  `education.gov.in`.
- OIST: the round table (deadlines with JST), eligibility, allowance, travel,
  and accommodation pages are all official `oist.jp` pages; the Apply portal
  is the official `graduateschool.oist.jp` application system.
- LFX: the canonical site redirect chain ends at the official
  `mentorship.linuxfoundation.org` docs and program directory.

## What was added

- Four Pratham detail records (HR, Learning & Development, Inclusive Education,
  and Legal) retain their official posting URLs and stable IDs. Their Apply
  destinations returned HTTP 401 after redirecting to Google Forms, so all four
  are withheld from the open feed. The Learning & Development, Inclusive
  Education, and Legal pages link to the same form.
- `/programs`: NITI Aayog Internship (Dec 2026 open, Jan 2027 upcoming,
  Nov 2026 closed), SURGE IIT Kanpur (3 closed 2026 rounds), ISRO
  Internships (IIRS needs confirmation, VSSC INT-09 upcoming), World Bank Pioneers
  (3 closed Fall/Winter 2026 rounds), OIST Research Internship (Fall dates
  announced, Apply needs confirmation; Spring closed), and LFX Mentorship.
- Sources directory: AICTE Internship Portal and LFX Mentorship browse links.
- Timed deadlines without a published zone on Government of India pages use
  Asia/Kolkata, documented here: India observes a single national timezone
  (IST, UTC+5:30), and the times (00:00/23:59 hrs) are quoted verbatim.
  OIST uses Asia/Tokyo and World Bank ICSID/DIME use UTC, both as published.

## Review queue

- Pratham Program Management Group: still hub-listed but posted September
  2024 with an email-only route. Confirm current openness with the organizer
  before publishing.
- Pratham roles can return to the open feed after the regular refresh finds
  a public form with its own response action and confirmed role name. New hub
  postings go to the manual review queue. A changed form requires review.
- IIRS publishes March and October deadlines, but the current notice only
  shows the July–October registration window. The general admissions login
  does not identify the March internship as accepting applications.
- OIST publishes a tentative Fall 2027 deadline, but its application link
  opens a shared account portal without public confirmation for that round.
  Keep the official round instructions visible and check before activating Apply.
- ISRO LPSC Slot-1, URSC April–June 2027, VSSC project slots, SAC, NRSC, and
  LPSC project work: routes or windows exist but lack published times, exact
  form URLs, or dated availability. Recheck from mid-February 2027.
- ISRO ISTRAC PDF, SHAR, MCF, NESAC, NARL, PRL, and IPRC centres: not
  fetched; availability unknown.
- World Bank Pioneers Spring/Summer round: only "January–February" is
  published. Recheck the program page in January for exact dates, then verify
  the Cornerstone requisition in a browser (JS-only).
- SURGE 2027: no call published yet. Recheck monthly from January 2027.
- LFX Mentorship terms: the program directory is JS-only. Verify an
  Accepting term with dates, stipend, and per-program Apply control in a
  browser before adding projects.
- AICTE individual listings: JS-rendered and login-gated. No reuse path is
  verified; keep browse-only.
- NITI portal health: the sandbox TLS stack rejected
  `workforindia.niti.gov.in`, while real Chrome rendered it. If the refresh
  worker ever fetches that host, confirm its trust store first.

## Refresh and maintenance

The employer feed is generated by the existing refresh worker. A scheduled run
also checks Pratham's live hub, reviews the recorded application destination
for each known role, and logs newly discovered postings for review. A partial
hub response does not close past roles. The worker merges checked-in first-party
reviews after restoring the previous snapshot, so an older cache cannot remove
newly reviewed records or overwrite newer verification results.

The program catalog is maintained from organizer announcements. Open program
rounds lose Apply after seven days without review or at the verified deadline,
whichever comes first. Upcoming rounds require a fresh check when they open.
The LFX and AICTE browse links go to the organizers' directories.

On 8 December 2026 the two recent scheduled GitHub runs and corresponding
preview jobs were skipped. The hosted daily refresh requires the existing
`INTERNRADAR_DAILY_REFRESH` repository variable. The preview handoff has its own
configuration and release gate. The NITI Aayog internship form returned HTTP
200 signed out in a separate first-party recheck.

The live workspace refresh published 70 detail records, of which 63 were open
and verified. Of those, 22 had India work locations and none had explicit India
applicant eligibility. The verified count excludes expired, closed, or withheld
records. Paytm's first attempt failed and a separate retry verified nine roles.
Konovo returned zero internship candidates, so its two previous roles were
closed after the successful board fetch.

Local validation passed for 174 backend tests, 35 frontend tests, TypeScript,
both snapshot validators, and the production build. Signed-out HTTP checks
covered all eight sources, including the four withheld Pratham routes, the
dedicated NITI Apply route, the withheld IIRS and OIST Apply routes, and the
LFX and AICTE directory links.
