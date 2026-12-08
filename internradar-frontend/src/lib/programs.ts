import { z } from "zod";
import records from "../../data/programs.json" with { type: "json" };

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const instant = z.string().datetime({ offset: true });
const https = z.string().url().refine((value) => /^https:\/\/[^/@]+(?:\/|$)/i.test(value), "Use an official HTTPS URL");
const zone = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, "Use an IANA timezone");

export const programTypes = ["Research program", "Open-source program", "Fellowship", "Internship program"] as const;
const roundSchema = z.object({
  id,
  label: z.string().min(1),
  status: z.enum(["open", "upcoming", "closed", "dates-not-announced", "needs-check"]),
  officialUrl: https,
  eligibilityUrl: https,
  eligibility: z.string().min(1),
  funding: z.string().min(1).optional(),
  allowance: z.string().min(1).optional(),
  travel_support: z.string().min(1).optional(),
  accommodation_support: z.string().min(1).optional(),
  applicationUrl: https.optional(),
  opensAt: instant.optional(),
  deadline: z.union([instant, z.string().date()]).optional(),
  deadlineZone: zone.optional(),
  lastCheckedAt: instant,
}).refine((round) => {
  const hasTimedDeadline = Boolean(round.deadline?.includes("T"));
  return (!hasTimedDeadline || Boolean(round.deadlineZone)) &&
    (round.status !== "open" || Boolean(round.applicationUrl)) &&
    (!round.opensAt || !round.deadline || Date.parse(round.opensAt) < endOfDeadline(round)) &&
    (round.status !== "upcoming" || Boolean(round.opensAt)) &&
    (round.status !== "dates-not-announced" || (!round.opensAt && !round.deadline && !round.applicationUrl));
}, "Application status, dates, timezone and URL must agree");

const catalog = z.array(z.object({
  id,
  title: z.string().min(1),
  type: z.enum(programTypes),
  organizer: z.string().min(1),
  summary: z.string().min(1),
  directoryUrl: https.optional(),
  rounds: z.array(roundSchema).refine((rounds) => new Set(rounds.map((round) => round.id)).size === rounds.length),
}).refine((program) => program.rounds.length > 0 || program.directoryUrl, "A program needs rounds or an official directory"))
  .refine((programs) => new Set(programs.map((program) => program.id)).size === programs.length);

export type Round = z.infer<typeof roundSchema>;
export const programs = catalog.parse(records);

export function endOfDeadline(round: { deadline?: string }): number {
  if (!round.deadline) return Infinity;
  if (round.deadline.includes("T")) return Date.parse(round.deadline);
  // A date-only deadline has no verified cutoff time; hide Apply at the start
  // of that calendar date in the earliest timezone.
  return Date.parse(`${round.deadline}T00:00:00+14:00`);
}

export function roundStatus(round: Round, now: number): Round["status"] {
  if (round.status === "closed" || now >= endOfDeadline(round)) return "closed";
  if (round.status === "dates-not-announced") return round.status;
  if (round.opensAt && now < Date.parse(round.opensAt)) return "upcoming";
  const checked = Date.parse(round.lastCheckedAt);
  if (round.status !== "open" || checked > now || now - checked >= 7 * 86400000) return "needs-check";
  return "open";
}

export function applicationFor(round: Round, now: number): string | undefined {
  return roundStatus(round, now) === "open" ? round.applicationUrl : undefined;
}

export const statusLabels = {
  open: "Open",
  upcoming: "Upcoming",
  closed: "Closed",
  "dates-not-announced": "Dates not announced",
  "needs-check": "Check with organizer",
};

export function programDate(value: string, timeZone = "UTC"): string {
  const dateOnly = !value.includes("T");
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    ...(dateOnly ? {} : { timeStyle: "short" }),
    timeZone: dateOnly ? "UTC" : timeZone,
  }).format(new Date(value));
}
