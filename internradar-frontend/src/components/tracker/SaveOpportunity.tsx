"use client";

import { saveTrackerItem, trackerKey } from "@/lib/tracker";
import type { TrackerItem } from "@/lib/tracker";
import { useTracker } from "@/lib/use-tracker";

export function SaveOpportunity({ item }: { item: TrackerItem }) {
  const { entries, state, error, change } = useTracker();
  const saved = entries.some((entry) => trackerKey(entry) === trackerKey(item));

  return (
    <>
      <button type="button" aria-pressed={saved} disabled={state !== "ready"}
        className="rounded-lg border border-line bg-raised px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-line-strong disabled:opacity-60"
        onClick={() => change((current) => saveTrackerItem(current, item))}>
        {saved ? "Saved" : "Save"}
      </button>
      {error ? <p role="alert" className="basis-full text-sm text-deadline">{error}</p> : null}
    </>
  );
}
