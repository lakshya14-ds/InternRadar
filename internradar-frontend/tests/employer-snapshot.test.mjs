import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { employerSnapshotSchema } from "../src/lib/employer-snapshot.mjs";

const generatedAt = "2026-12-08T12:00:00Z";

function firstPartyJob(overrides = {}) {
  const posting_id = "hr-internship-delhi";
  return {
    id: createHash("sha256").update(`first-party:pratham:${posting_id}`).digest("hex").slice(0, 32),
    provider: "first-party",
    board: "pratham",
    posting_id,
    title: "HR Internship, Delhi",
    employer: "Pratham",
    location: "Delhi",
    country: "IN",
    work_mode: "On-site",
    stipend: null,
    compensation: null,
    eligibility: "Bachelor's degree in Human Resources or related field.",
    posted_at: null,
    deadline: null,
    deadline_date: null,
    last_verified_at: generatedAt,
    verification_status: "verified",
    application_status: "open",
    final_destination: "https://forms.gle/2TacVYM2CPovUGTH8",
    posting_url: "https://www.pratham.org/2026/11/10/hr-internship-delhi/",
    discovered_via: null,
    attribution_url: null,
    india_eligible: null,
    ...overrides,
  };
}

const snapshot = (listings) => ({ version: 1, generated_at: generatedAt, listings });

test("a reviewed first-party listing with canonical posting link validates", () => {
  const parsed = employerSnapshotSchema.parse(snapshot([firstPartyJob()]));
  assert.equal(parsed.listings.length, 1);
  assert.equal(
    parsed.listings[0].posting_url,
    "https://www.pratham.org/2026/11/10/hr-internship-delhi/",
  );
});

test("first-party listings reject off-host destinations and missing posting links", () => {
  for (const overrides of [
    { final_destination: "https://evil.test/apply" },
    { final_destination: "https://docs.google.com/spreadsheets/d/x" },
    { posting_url: null },
    { posting_url: "https://www.pratham.org/2026/11/10/other-role/" },
    { posting_id: "hr internship Delhi!" },
  ]) {
    assert.throws(
      () => employerSnapshotSchema.parse(snapshot([firstPartyJob(overrides)])),
      "expected invalid first-party listing to fail validation",
    );
  }
});

test("first-party records accept docs-hosted form destinations", () => {
  const parsed = employerSnapshotSchema.parse(snapshot([firstPartyJob({
    final_destination: "https://docs.google.com/forms/d/e/abc123/viewform",
  })]));
  assert.equal(parsed.listings.length, 1);
});
