import assert from "node:assert/strict";
import test from "node:test";
import { applicationFor, programs, roundStatus } from "../src/lib/programs.ts";

const now = Date.parse("2026-12-06T14:00:00Z");
const cern = programs.find((program) => program.id === "cern-summer-student")!.rounds[0];
const gsoc = programs.find((program) => program.id === "google-summer-of-code")!;

test("reviewed open rounds expose the organizer URL until the check or deadline expires", () => {
  assert.equal(roundStatus(cern, now), "open");
  assert.equal(applicationFor(cern, now), cern.applicationUrl);
  const stale = Date.parse(cern.lastCheckedAt) + 7 * 86400000;
  assert.equal(roundStatus(cern, stale), "needs-check");
  assert.equal(applicationFor(cern, stale), undefined);
  assert.equal(roundStatus(cern, Date.parse(cern.deadline!)), "closed");
  assert.equal(applicationFor(cern, Date.parse(cern.deadline!)), undefined);
});

test("upcoming and undated rounds cannot self-publish an Apply link; history stays closed", () => {
  const [upcoming, previous] = gsoc.rounds;
  assert.equal(gsoc.type, "Open-source program");
  assert.equal(roundStatus(upcoming, now), "upcoming");
  assert.equal(applicationFor(upcoming, Date.parse(upcoming.opensAt!)), undefined);
  assert.equal(roundStatus(previous, now), "closed");
  assert.equal(roundStatus({ ...upcoming, status: "dates-not-announced", opensAt: undefined, deadline: undefined }, now), "dates-not-announced");
});
