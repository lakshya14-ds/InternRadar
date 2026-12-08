import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import type { z } from "zod";
import { employerSnapshotSchema, listingSchema, sourceSchema } from "./employer-snapshot.mjs";

export { workModes, providerNames } from "./employer-snapshot.mjs";

export type PublicInternship = z.infer<typeof listingSchema>;
export type PublicSource = z.infer<typeof sourceSchema>;
export type PublicSnapshot = z.infer<typeof employerSnapshotSchema>;
type Snapshot = z.infer<typeof employerSnapshotSchema>;

export function isIndiaEligible(job: PublicInternship): boolean {
  return job.india_eligible === true;
}

const maxVerificationAge = 48 * 60 * 60 * 1000;
export const readPublicSnapshot = cache(async (): Promise<Snapshot | null> => {
  const filename = process.env.INTERNRADAR_SNAPSHOT_PATH || path.join(process.cwd(), "data", "internships.json");
  try {
    return employerSnapshotSchema.parse(JSON.parse(await readFile(filename, "utf8")));
  } catch {
    return null;
  }
});

export function internshipStatus(job: PublicInternship, now: number): "open" | "closed" | "stale" {
  if (job.application_status === "closed" || (job.deadline && Date.parse(job.deadline) <= now)) {
    return "closed";
  }
  const verified = Date.parse(job.last_verified_at);
  if (job.verification_status !== "verified" || verified > now || now - verified >= maxVerificationAge) {
    return "stale";
  }
  if (job.provider === "first-party" && new URL(job.final_destination).hostname !== "docs.google.com") {
    return "stale";
  }
  return "open";
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const countryNames = new Intl.DisplayNames("en", { type: "region", fallback: "none" });

export function publicLocation(job: PublicInternship): string {
  const country = job.country && /^[A-Z]{2}$/.test(job.country) ? countryNames.of(job.country) : job.country;
  if (!job.location) return country || "Location not specified";
  if (!country || job.location.toLowerCase().includes(country.toLowerCase())) return job.location;
  if (["US", "USA"].includes(job.country ?? "") && /\b(?:US|USA|United States)\b/.test(job.location)) return job.location;
  return `${job.location}, ${country}`;
}

export function publicDate(iso: string): string {
  return `${dateFormat.format(new Date(iso))} IST`;
}

const calendarDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
const utcDateTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export function publicDeadline(instant: string, dateOnly: string | null | undefined): string {
  return dateOnly ? calendarDate.format(new Date(dateOnly)) : publicDate(instant);
}

export function sourceDeadline(instant: string, dateOnly: string | null | undefined): string {
  if (dateOnly) return publicDeadline(instant, dateOnly);
  const offset = instant.match(/([+-])(\d{2}):?(\d{2})$/);
  const minutes = offset ? (offset[1] === "-" ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3])) : 0;
  const sourceTime = new Date(Date.parse(instant) + minutes * 60_000);
  return `${utcDateTime.format(sourceTime)} UTC${offset && minutes !== 0 ? `${offset[1]}${offset[2]}:${offset[3]}` : ""}`;
}
