import assert from "node:assert/strict";
import test from "node:test";
import { readTracker, saveTrackerItem, trackerDetail, trackerKey, updateTrackerItem, writeTracker } from "../src/lib/tracker.ts";
import type { TrackerItem } from "../src/lib/tracker.ts";

const internship: TrackerItem = { kind: "internship", id: "a".repeat(32), title: "Engineering Intern", organization: "Employer" };
const round: TrackerItem = { kind: "program", id: "program", roundId: "2026", title: "Program · 2026", organization: "Organizer" };

function storage() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value) };
}

test("saving, editing and removing survive a fresh read, with idempotent saves", () => {
  const browser = storage();
  writeTracker(browser, (items) => saveTrackerItem(items, internship));
  const key = trackerKey(internship);
  writeTracker(browser, (items) => updateTrackerItem(items, key, { stage: "Applied", followUp: "2026-12-12", note: "Check in next week" }));
  const [entry, duplicate] = writeTracker(browser, (items) => saveTrackerItem(items, { ...internship, title: "Updated title" }));
  assert.equal(duplicate, undefined);
  assert.deepEqual(entry, { ...internship, stage: "Applied", followUp: "2026-12-12", note: "Check in next week" });
  writeTracker(browser, (items) => items.filter((item) => trackerKey(item) !== key));
  assert.deepEqual(writeTracker(browser, (items) => items), []);
});

test("program rounds stay separate and anchor to the intended round", () => {
  const nextRound = { ...round, roundId: "2027" };
  assert.equal(saveTrackerItem(saveTrackerItem([], round), nextRound).length, 2);
  assert.equal(trackerDetail(nextRound), "/programs/program#round-2027");
});

test("older records gain defaults, invalid records are skipped, and unknown versions are preserved", () => {
  assert.deepEqual(readTracker(JSON.stringify({ version: 1, entries: [null, { ...internship, id: "../unsafe" }, round] })), [
    { ...round, stage: "Saved", followUp: null, note: "" },
  ]);
  assert.throws(() => writeTracker({ getItem: () => '{"version":2}', setItem: () => assert.fail("must not overwrite") }, (items) => saveTrackerItem(items, round)));
});

test("a failed browser write surfaces an error to the caller", () => {
  assert.throws(() => writeTracker({ getItem: () => null, setItem: () => { throw new Error("Storage disabled"); } }, (items) => saveTrackerItem(items, round)), /Storage disabled/);
});
