import assert from "node:assert/strict";
import test from "node:test";
import { isIndiaEligible } from "../src/lib/public-internships.ts";
import type { PublicInternship } from "../src/lib/public-internships.ts";
import {
  clearHimalayasCache,
  eligibilityLabel,
  fetchHimalayasSection,
  isWorldwide,
  jobStatusUrl,
  mapHimalayasJob,
  openEmployerKeySet,
  openToIndia,
  restrictionsMissing,
  suppressEmployerDuplicates,
} from "../src/lib/himalayas.ts";
import type { HimalayasJob } from "../src/lib/himalayas.ts";
import { exploreSources } from "../src/lib/sources.ts";

const NOW = Date.parse("2026-12-06T10:00:00Z");

test("the India filter needs explicit evidence", () => {
  const base = {} as PublicInternship;
  assert.equal(isIndiaEligible({ ...base, india_eligible: true }), true);
  assert.equal(isIndiaEligible({ ...base, india_eligible: false }), false);
  assert.equal(isIndiaEligible({ ...base, india_eligible: null }), false);
  assert.equal(isIndiaEligible({ ...base }), false);
});

const GUID = "https://himalayas.app/companies/acme/jobs/software-intern";
const APP = "https://himalayas.app/companies/acme/jobs/software-intern?utm_source=api";

function rawJob(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    guid: GUID,
    applicationLink: APP,
    title: "Software Intern",
    companyName: "Acme",
    companySlug: "acme",
    employmentType: "Intern",
    locationRestrictions: [],
    timezoneRestrictions: [],
    excerpt: "Summer role",
    description: "<p>Full HTML description</p>",
    pubDate: NOW / 1000 - 3600,
    expiryDate: NOW / 1000 + 86400,
    ...overrides,
  };
}

test("Himalayas mapping requires an Intern type, IDs, links, and a live expiry", () => {
  const job = mapHimalayasJob(rawJob(), NOW);
  assert.ok(job);
  assert.equal(job?.applicationLink, APP);
  assert.equal(job?.key, "https://himalayas.app/jobs/api/companies/acme/jobs/software-intern");
  assert.equal(mapHimalayasJob(rawJob({ employmentType: "Full Time" }), NOW), null);
  assert.equal(mapHimalayasJob(rawJob({ guid: "https://himalayas.app/jobs/1" }), NOW), null);
  assert.equal(mapHimalayasJob(rawJob({ applicationLink: "https://evil.test/apply" }), NOW), null);
  assert.equal(mapHimalayasJob(rawJob({ expiryDate: NOW / 1000 - 1 }), NOW), null);
  assert.equal(mapHimalayasJob(rawJob({ title: "  " }), NOW), null);
  assert.equal(mapHimalayasJob(rawJob({ locationRestrictions: "worldwide" }), NOW), null);
});

test("worldwide, restricted, and missing eligibility stay distinct", () => {
  const worldwide = mapHimalayasJob(rawJob(), NOW) as HimalayasJob;
  const india = mapHimalayasJob(rawJob({ locationRestrictions: ["India", "Germany"] }), NOW) as HimalayasJob;
  const usOnly = mapHimalayasJob(rawJob({ locationRestrictions: ["United States"] }), NOW) as HimalayasJob;
  const missing = mapHimalayasJob(rawJob({ locationRestrictions: null }), NOW) as HimalayasJob;
  assert.equal(isWorldwide(worldwide), true);
  assert.equal(restrictionsMissing(worldwide), false);
  assert.equal(openToIndia(worldwide), true);
  assert.equal(openToIndia(india), true);
  assert.equal(openToIndia(usOnly), false);
  assert.equal(openToIndia(missing), false);
  assert.equal(restrictionsMissing(missing), true);
  assert.equal(eligibilityLabel(worldwide), "Open worldwide");
  assert.equal(eligibilityLabel(missing), "Eligibility not specified");
  assert.equal(eligibilityLabel(usOnly), "Open to applicants in United States");
});

test("Himalayas pay keeps the provider's amount, currency, and period", () => {
  const job = (overrides: Record<string, unknown>) => mapHimalayasJob(rawJob(overrides), NOW);
  assert.equal(job({})?.pay, null);
  assert.equal(job({ minSalary: 15000, maxSalary: 21000, currency: "INR", salaryPeriod: "monthly" })?.pay, "INR 15,000–21,000 per month");
  assert.equal(job({ maxSalary: 35, currency: "USD", salaryPeriod: "hourly" })?.pay, "Up to USD 35 per hour");
  assert.equal(job({ minSalary: 30, maxSalary: 30, currency: "USD", salaryPeriod: "hourly" })?.pay, "USD 30 per hour");
  assert.equal(job({ minSalary: 35, maxSalary: 20, currency: "USD" })?.pay, null);
  assert.equal(job({ minSalary: 35 })?.pay, null);
});

test("employer-feed duplicates are suppressed from the Himalayas section", () => {
  const keys = openEmployerKeySet([{ employer: "Acme", title: "Software Intern" }]);
  const dupe = mapHimalayasJob(rawJob(), NOW) as HimalayasJob;
  const other = mapHimalayasJob(rawJob({
    guid: "https://himalayas.app/companies/beta/jobs/design-intern",
    applicationLink: "https://himalayas.app/companies/beta/jobs/design-intern",
    title: "Design Intern",
    companyName: "Beta",
  }), NOW) as HimalayasJob;
  assert.deepEqual(suppressEmployerDuplicates([dupe, other], keys).map((job) => job.company), ["Beta"]);
  assert.deepEqual(suppressEmployerDuplicates([dupe, other], new Set()), [dupe, other]);
});

test("single-job status URLs derive strictly from the provider guid", () => {
  assert.equal(jobStatusUrl(GUID), "https://himalayas.app/jobs/api/companies/acme/jobs/software-intern");
  assert.equal(jobStatusUrl("https://himalayas.app/jobs/api/companies/acme/jobs/x"), null);
  assert.equal(jobStatusUrl("https://evil.test/companies/acme/jobs/x"), null);
  assert.equal(jobStatusUrl(null), null);
});

test("Himalayas display objects carry no export or markup fields", () => {
  const job = mapHimalayasJob(rawJob(), NOW) as unknown as Record<string, unknown>;
  assert.deepEqual(Object.keys(job).sort(), [
    "applicationLink", "company", "employmentType", "excerpt", "expiresAt",
    "key", "locationRestrictions", "pay", "publishedAt", "title",
  ].sort());
  assert.ok(!("description" in job || "guid" in job || "companyLogo" in job));
});

function stubFetch(routes: Record<string, { status: number; data?: unknown }>): typeof fetch {
  return (async (input: unknown) => {
    const url = String(input);
    const route = Object.entries(routes).find(([needle]) => url.includes(needle))?.[1] ?? { status: 404 };
    return {
      status: route.status,
      ok: route.status >= 200 && route.status < 300,
      json: async () => route.data ?? {},
    };
  }) as unknown as typeof fetch;
}

test("the Himalayas section verifies open status and survives a rate limit", async () => {
  clearHimalayasCache();
  const open = stubFetch({
    "employment_type=Intern&ai_training=hide&sort=recent&page=1": { status: 200, data: { jobs: [rawJob()] } },
    "employment_type=Intern&ai_training=hide&sort=recent&page=2": { status: 200, data: { jobs: [] } },
    "https://himalayas.app/jobs/api/companies": { status: 200, data: { job: rawJob() } },
  });
  const section = await fetchHimalayasSection(new Set(), open, NOW);
  assert.equal(section.status.state, "ok");
  assert.equal(section.jobs.length, 1);
  assert.equal(section.jobs[0]?.applicationLink, APP);

  clearHimalayasCache();
  const closed = stubFetch({
    "sort=recent&page=1": { status: 200, data: { jobs: [rawJob()] } },
    "sort=recent&page=2": { status: 200, data: { jobs: [] } },
    "https://himalayas.app/jobs/api/companies": { status: 410, data: {} },
  });
  const gone = await fetchHimalayasSection(new Set(), closed, NOW);
  assert.equal(gone.status.state, "ok");
  assert.equal(gone.jobs.length, 0);

  clearHimalayasCache();
  const limited = stubFetch({ "https://himalayas.app/jobs/api/search": { status: 429 } });
  const unavailable = await fetchHimalayasSection(new Set(), limited, NOW);
  assert.equal(unavailable.status.state, "unavailable");
  assert.equal(unavailable.jobs.length, 0);
  assert.match(unavailable.status.error ?? "", /allowance/);
  clearHimalayasCache();
});

test("an internship cannot outlive its expiry inside the provider cache", async () => {
  clearHimalayasCache();
  const job = rawJob({ expiryDate: Math.floor(NOW / 1000) + 5 });
  const open = stubFetch({
    "sort=recent&page=1": { status: 200, data: { jobs: [job] } },
    "sort=recent&page=2": { status: 200, data: { jobs: [] } },
    "https://himalayas.app/jobs/api/companies": { status: 200, data: { job } },
  });
  assert.equal((await fetchHimalayasSection(new Set(), open, NOW)).jobs.length, 1);
  assert.equal((await fetchHimalayasSection(new Set(), open, NOW + 6000)).jobs.length, 0);
  clearHimalayasCache();
});

test("the explore section links all seven platforms with exact labels", () => {
  assert.deepEqual(exploreSources.map((source) => [source.name, source.href, source.linkLabel]), [
    ["Himalayas", "https://himalayas.app/jobs", "Browse on Himalayas"],
    ["We Work Remotely", "https://weworkremotely.com/", "Browse on We Work Remotely"],
    ["HiringCafe", "https://hiringcafe.com/", "Browse on HiringCafe"],
    ["Wellfound", "https://wellfound.com/jobs", "Browse on Wellfound"],
    ["Y Combinator Jobs", "https://www.ycombinator.com/jobs", "Browse on Y Combinator"],
    ["AICTE Internship Portal", "https://internship.aicte-india.org/internships", "Browse on AICTE"],
    ["LFX Mentorship", "https://mentorship.linuxfoundation.org/programs", "Browse on LFX"],
  ]);
  assert.ok(exploreSources.every((source) => !source.live || ["Himalayas", "We Work Remotely"].includes(source.name)));
});
