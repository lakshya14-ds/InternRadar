import { z } from "zod";

export const stages = ["Saved", "Applied", "Interviewing", "Offer received", "Closed"] as const;
export const noteLimit = 500;
export const trackerStorageKey = "internradar.tracker";

const slug = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const details = z.object({ title: z.string().min(1).max(400), organization: z.string().min(1).max(200) });
const identity = z.discriminatedUnion("kind", [
  details.extend({ kind: z.literal("internship"), id: z.string().regex(/^[a-f0-9]{32}$/) }),
  details.extend({ kind: z.literal("program"), id: slug, roundId: slug }),
]);
const progress = z.object({
  stage: z.enum(stages).default("Saved"),
  followUp: z.string().date().nullable().default(null),
  note: z.string().max(noteLimit).default(""),
});
const record = z.intersection(identity, progress);
const envelope = z.object({ version: z.literal(1), entries: z.array(z.unknown()) });

export type TrackerItem = z.infer<typeof identity>;
export type TrackerEntry = z.infer<typeof record>;
export type TrackerProgress = z.infer<typeof progress>;

export function trackerKey(item: TrackerItem): string {
  return item.kind === "internship" ? `internship:${item.id}` : `program:${item.id}:${item.roundId}`;
}

export function trackerDetail(item: TrackerItem): string {
  return item.kind === "internship" ? `/internships/${item.id}` : `/programs/${item.id}#round-${item.roundId}`;
}

export function readTracker(raw: string | null): TrackerEntry[] {
  if (raw === null) return [];
  const { entries } = envelope.parse(JSON.parse(raw));
  const valid = new Map<string, TrackerEntry>();
  for (const entry of entries) {
    const result = record.safeParse(entry);
    if (result.success) valid.set(trackerKey(result.data), result.data);
  }
  return [...valid.values()];
}

export function saveTrackerItem(entries: TrackerEntry[], item: TrackerItem): TrackerEntry[] {
  if (entries.some((entry) => trackerKey(entry) === trackerKey(item))) return entries;
  return [...entries, record.parse(item)];
}

export function updateTrackerItem(entries: TrackerEntry[], key: string, changes: Partial<TrackerProgress>): TrackerEntry[] {
  return entries.map((entry) => trackerKey(entry) === key ? record.parse({ ...entry, ...changes }) : entry);
}

export function writeTracker(storage: Pick<Storage, "getItem" | "setItem">, change: (entries: TrackerEntry[]) => TrackerEntry[]) {
  const current = readTracker(storage.getItem(trackerStorageKey));
  const entries = change(current);
  if (entries !== current) storage.setItem(trackerStorageKey, JSON.stringify({ version: 1, entries }));
  return entries;
}
