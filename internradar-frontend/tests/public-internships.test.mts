import assert from "node:assert/strict";
import test from "node:test";
import { internshipStatus, sourceDeadline } from "../src/lib/public-internships.ts";
import type { PublicInternship } from "../src/lib/public-internships.ts";

const verified = Date.parse("2026-12-06T10:00:00Z");
const hour = 60 * 60 * 1000;
const listing = {
  application_status: "open",
  verification_status: "verified",
  last_verified_at: new Date(verified).toISOString(),
  deadline: null,
} as PublicInternship;

test("a skipped refresh expires verification at 48 hours", () => {
  assert.equal(internshipStatus(listing, verified + 48 * hour - 1), "open");
  assert.equal(internshipStatus(listing, verified + 48 * hour), "stale");
});

test("an employer deadline closes a previously verified listing", () => {
  const deadline = new Date(verified + hour).toISOString();
  assert.equal(internshipStatus({ ...listing, deadline }, verified + hour), "closed");
  assert.equal(internshipStatus({ ...listing, application_status: "closed" }, verified), "closed");
});

test("an invalidated link is stale even with a recent successful check", () => {
  assert.equal(internshipStatus({ ...listing, verification_status: "unverified" }, verified), "stale");
});

test("a legacy first-party short link does not establish form verification", () => {
  const reviewed = { ...listing, provider: "first-party" as const };
  assert.equal(internshipStatus({ ...reviewed, final_destination: "https://forms.gle/short" }, verified), "stale");
  assert.equal(internshipStatus({ ...reviewed, final_destination: "https://docs.google.com/forms/d/e/abc/viewform" }, verified), "open");
});

test("closing deadlines retain the published calendar day and offset", () => {
  assert.match(sourceDeadline("2026-12-07T01:00:00+05:30", null), /^7 Dec 2026.*UTC\+05:30$/);
  assert.equal(sourceDeadline("2026-12-07T10:00:00Z", "2026-12-07"), "7 Dec 2026");
});
