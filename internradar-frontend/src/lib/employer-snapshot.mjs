import { z } from "zod";

const timestamp = z.string().datetime({ offset: true });
export const workModes = /** @type {const} */ (["Remote", "Hybrid", "On-site"]);
export const providerNames = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", weworkremotely: "We Work Remotely" };
export const listingSchema = z.object({
  id: z.string().regex(/^[a-f0-9]{32}$/),
  provider: z.enum(["greenhouse", "lever", "ashby", "weworkremotely"]),
  board: z.string().regex(/^[a-zA-Z0-9_-]+$/),
  posting_id: z.string().regex(/^[a-fA-F0-9-]+$/),
  title: z.string().min(1),
  employer: z.string().min(1),
  location: z.string().nullable(),
  country: z.string().nullish(),
  work_mode: z.enum(workModes).nullable(),
  stipend: z.string().nullable(),
  compensation: z.string().nullable(),
  eligibility: z.string().nullable(),
  posted_at: timestamp.nullable(),
  deadline: timestamp.nullable(),
  deadline_date: z.string().date().nullish(),
  last_verified_at: timestamp,
  verification_status: z.enum(["verified", "unverified"]),
  application_status: z.enum(["open", "closed"]),
  final_destination: z.string().url(),
  discovered_via: z.string().nullish(),
  attribution_url: z.string().url().nullish(),
  india_eligible: z.boolean().nullish(),
});
export const sourceSchema = z.object({
  provider: z.enum(["greenhouse", "lever", "ashby", "weworkremotely"]),
  board: z.string(),
  employer: z.string(),
  checked_at: timestamp,
  last_success_at: timestamp.nullable(),
  outcome: z.enum(["success", "error"]),
  fetched: z.number().int().nonnegative(),
  accepted: z.number().int().nonnegative(),
  candidates: z.number().int().nonnegative().nullish(),
  rejections: z.record(z.string(), z.number().int().nonnegative()),
  error: z.string().nullable(),
});
const snapshotSchema = z.object({
  version: z.literal(1),
  generated_at: timestamp,
  listings: z.array(listingSchema),
  sources: z.array(sourceSchema).optional(),
});

const allowedHosts = {
  greenhouse: ["boards.greenhouse.io", "job-boards.greenhouse.io"],
  lever: ["jobs.lever.co"],
  ashby: ["jobs.ashbyhq.com"],
};

function hasExactDestination(job) {
  const hosts = allowedHosts[job.provider];
  if (!hosts) return false;
  const url = new URL(job.final_destination);
  if (
    url.protocol !== "https:" || url.username || url.password || url.port ||
    !hosts.includes(url.hostname)
  ) return false;

  const pathname = url.pathname.replace(/\/$/, "");
  if (job.provider === "greenhouse") {
    for (const [key, value] of url.searchParams) {
      if (["gh_jid", "token"].includes(key.toLowerCase()) && value !== job.posting_id) return false;
    }
    return pathname === `/${job.board}/jobs/${job.posting_id}`;
  }
  const detail = `/${job.board}/${job.posting_id}`;
  const application = job.provider === "lever" ? "apply" : "application";
  return pathname === detail || pathname === `${detail}/${application}`;
}

export const employerSnapshotSchema = snapshotSchema.superRefine((snapshot, ctx) => {
  const ids = new Set();
  for (const [index, job] of snapshot.listings.entries()) {
    if (ids.has(job.id) || !hasExactDestination(job) || Date.parse(job.last_verified_at) > Date.parse(snapshot.generated_at)) {
      ctx.addIssue({ code: "custom", path: ["listings", index], message: "Duplicate ID, invalid verification timestamp, or incorrect ATS destination" });
    }
    ids.add(job.id);
  }
});
