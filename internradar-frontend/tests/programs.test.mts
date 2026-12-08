import assert from "node:assert/strict";
import test from "node:test";
import { applicationFor, endOfDeadline, programs, roundStatus } from "../src/lib/programs.ts";

const now = Date.parse("2026-12-06T14:00:00Z");
const auditNow = Date.parse("2026-12-08T11:00:00Z");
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

test("NITI monthly windows separate open, upcoming, and closed rounds", () => {
  const niti = programs.find((program) => program.id === "niti-aayog-internship")!;
  const december = niti.rounds.find((round) => round.id === "2026-12")!;
  assert.equal(roundStatus(december, auditNow), "open");
  assert.equal(applicationFor(december, auditNow), december.applicationUrl);
  assert.equal(roundStatus(niti.rounds.find((round) => round.id === "2027-01")!, auditNow), "upcoming");
  assert.equal(roundStatus(niti.rounds.find((round) => round.id === "2026-11")!, auditNow), "closed");
  assert.match(december.funding ?? "", /Unpaid/);
});

test("the December NITI deadline qualifies for closing soon while distant rounds stay out", () => {
  const niti = programs.find((program) => program.id === "niti-aayog-internship")!;
  const december = niti.rounds.find((round) => round.id === "2026-12")!;
  const cutoff = endOfDeadline(december);
  assert.ok(applicationFor(december, auditNow));
  assert.ok(cutoff > auditNow && cutoff <= auditNow + 7 * 86400000);
  const oist = programs.find((program) => program.id === "oist-research-internship")!;
  const fall = oist.rounds.find((round) => round.id === "fall-2027")!;
  assert.ok(endOfDeadline(fall) > auditNow + 7 * 86400000);
});

test("OIST shows support and announced dates without routing to a generic account portal", () => {
  const oist = programs.find((program) => program.id === "oist-research-internship")!;
  const fall = oist.rounds.find((round) => round.id === "fall-2027")!;
  assert.equal(roundStatus(fall, auditNow), "needs-check");
  assert.equal(applicationFor(fall, auditNow), undefined);
  assert.equal(fall.allowance, "2,400 JPY per working day.");
  assert.match(fall.travel_support ?? "", /round-trip/);
  assert.match(fall.accommodation_support ?? "", /Furnished accommodation/);
  assert.equal(roundStatus(oist.rounds.find((round) => round.id === "spring-2027")!, auditNow), "closed");
});

test("SURGE, WBG, and ISRO rounds keep their audited statuses", () => {
  const surge = programs.find((program) => program.id === "surge-iitk")!;
  assert.equal(surge.rounds.length, 3);
  for (const round of surge.rounds) assert.equal(roundStatus(round, auditNow), "closed");
  const wbg = programs.find((program) => program.id === "wbg-pioneers")!;
  assert.equal(wbg.rounds.length, 3);
  for (const round of wbg.rounds) {
    assert.equal(roundStatus(round, auditNow), "closed");
    assert.equal(applicationFor(round, auditNow), undefined);
  }
  const isro = programs.find((program) => program.id === "isro-internships")!;
  const iirs = isro.rounds.find((round) => round.id === "iirs-2027-03")!;
  assert.equal(roundStatus(iirs, auditNow), "needs-check");
  assert.equal(applicationFor(iirs, auditNow), undefined);
  assert.equal(roundStatus(isro.rounds.find((round) => round.id === "vssc-int-09")!, auditNow), "upcoming");
});

test("LFX is discoverable without fabricating a project or application window", () => {
  const lfx = programs.find((program) => program.id === "lfx-mentorship")!;
  assert.equal(lfx.type, "Open-source program");
  assert.equal(lfx.directoryUrl, "https://mentorship.linuxfoundation.org/programs");
  assert.deepEqual(lfx.rounds, []);
});
