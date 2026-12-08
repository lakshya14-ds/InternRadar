"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import type { OpportunityAvailability } from "@/lib/opportunity-availability";
import { noteLimit, stages, trackerDetail, trackerKey, updateTrackerItem } from "@/lib/tracker";
import type { TrackerEntry, TrackerProgress } from "@/lib/tracker";
import { useTracker } from "@/lib/use-tracker";

const field = "w-full rounded-lg border border-line bg-raised px-3 py-2 text-sm text-ink";

function TrackerCard({ entry, current, fallback, edit, remove }: {
  entry: TrackerEntry;
  current?: OpportunityAvailability;
  fallback: string;
  edit: (changes: Partial<TrackerProgress>) => boolean;
  remove: () => void;
}) {
  const item = current?.item ?? entry;
  const deadline = current?.deadline;
  const [savedDetails, setSavedDetails] = useState(false);

  function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const followUp = String(values.get("followUp") || "") || null;
    const note = String(values.get("note") || "");
    setSavedDetails(edit({ followUp, note }));
  }

  return (
    <li className="discovery-pane min-w-0 rounded-2xl p-5">
      <h2 className="break-words text-lg font-semibold text-ink">
        {current ? <Link className="hover:text-action" href={trackerDetail(item)}>{item.title}</Link> : item.title}
      </h2>
      <p className="mt-1 break-words text-sm text-mist">{item.organization}</p>
      <p className="mt-3 text-sm text-mist">Availability <strong className="ml-1 font-semibold text-ink">{current?.status ?? fallback}</strong></p>
      {deadline ? <p className="mt-1 text-sm font-medium text-deadline">Application deadline <time dateTime={deadline.value}>{deadline.label}</time></p> : null}
      {current?.applyPath ? <a href={current.applyPath} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-semibold text-action underline underline-offset-4">Apply on official site (opens in a new tab)</a> : null}
      <label className="mt-4 grid gap-1.5 text-sm font-medium text-ink sm:max-w-xs">
        Application stage
        <select value={entry.stage} className={field} onChange={(event) => edit({ stage: event.target.value as TrackerProgress["stage"] })}>
          {stages.map((stage) => <option key={stage}>{stage}</option>)}
        </select>
      </label>
      <form className="mt-4 grid gap-3" onSubmit={saveDetails} onChange={() => setSavedDetails(false)}>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium text-ink sm:max-w-xs">
          Follow-up date
          <input name="followUp" type="date" className={field} key={entry.followUp ?? "none"} defaultValue={entry.followUp ?? ""} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          Private note
          <textarea name="note" rows={2} maxLength={noteLimit} className={field} key={entry.note} defaultValue={entry.note} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="rounded-lg border border-line bg-raised px-3 py-2 text-sm font-semibold text-ink transition-colors hover:border-line-strong">Save details</button>
          <button type="button" className="rounded-lg px-3 py-2 text-sm text-mist underline underline-offset-4" onClick={remove}>Remove</button>
          {savedDetails ? <span role="status" className="text-sm text-mist">Details saved</span> : null}
        </div>
      </form>
    </li>
  );
}

export function TrackerList({ opportunities, feedAvailable, now }: { opportunities: OpportunityAvailability[]; feedAvailable: boolean; now: number }) {
  const { entries, state, error, change } = useTracker();
  const available = new Map(opportunities.map((opportunity) => [trackerKey(opportunity.item), opportunity]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sorted = entries.map((entry) => {
    const key = trackerKey(entry);
    const current = available.get(key);
    const deadline = current?.deadline?.cutoff ?? Infinity;
    const followUp = entry.followUp ? Date.parse(`${entry.followUp}T00:00:00`) : Infinity;
    const next = Math.min(deadline > now ? deadline : Infinity, followUp >= today.getTime() ? followUp : Infinity);
    return { entry, key, current, next };
  }).sort((a, b) => a.next === b.next ? a.entry.title.localeCompare(b.entry.title) : a.next - b.next);

  return (
    <div className="mt-7">
      {error ? <p role="alert" className="mb-4 rounded-lg border border-deadline/40 bg-deadline/10 p-3 text-sm text-deadline">{error}</p> : null}
      {state === "loading" ? <p role="status" className="text-sm text-mist">Loading your tracker…</p> : null}
      {state === "ready" && !entries.length ? (
        <div className="discovery-pane rounded-2xl p-5">
          <h2 className="font-semibold text-ink">No saved opportunities yet</h2>
          <p className="mt-2 text-sm text-mist">Choose Save on an opportunity’s detail page to add it here.</p>
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-action underline underline-offset-4">
            <Link href="/internships">Browse internships</Link><Link href="/programs">Browse programs</Link>
          </div>
        </div>
      ) : null}
      {state === "ready" && entries.length ? (
        <ul className="grid items-start gap-4 md:grid-cols-2">
          {sorted.map(({ entry, key, current }) => <TrackerCard key={key} entry={entry} current={current}
            fallback={entry.kind === "internship" && !feedAvailable ? "Feed temporarily unavailable" : "No longer listed"}
            edit={(changes) => change((items) => updateTrackerItem(items, key, changes))}
            remove={() => change((items) => items.filter((item) => trackerKey(item) !== key))} />)}
        </ul>
      ) : null}
    </div>
  );
}
