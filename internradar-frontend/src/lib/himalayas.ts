// SERVER ONLY. Never import this module from a client component.
//
// Himalayas API data is rendered into server HTML only. Per the API terms it
// must never be written to the public snapshot, workflow artifacts, JSON
// downloads, outbound feeds, or JobPosting structured data, and Apply must
// always use the provider's own applicationLink.

export const HIMALAYAS_BROWSE_URL = "https://himalayas.app/jobs";
export const HIMALAYAS_CREDIT_URL = "https://himalayas.app";
const SEARCH_URL = "https://himalayas.app/jobs/api/search?employment_type=Intern&ai_training=hide&sort=recent";
const MAX_PAGES = 2;
const MAX_SHOWN = 8;
const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const FAILURE_TTL_MS = 5 * 60 * 1000;
const GUID_PATTERN = /^https:\/\/himalayas\.app\/companies\/([^/]+)\/jobs\/([^/?#]+)\/?$/;

export interface HimalayasJob {
  key: string;
  title: string;
  company: string;
  excerpt: string | null;
  pay: string | null;
  employmentType: string;
  applicationLink: string;
  /** Country names where applicants must be based. Empty means worldwide. Null means the field was missing. */
  locationRestrictions: string[] | null;
  expiresAt: number | null;
  publishedAt: number | null;
}

export interface HimalayasStatus {
  state: "ok" | "unavailable";
  checkedAt: number;
  succeededAt: number | null;
  fetched: number;
  shown: number;
  error: string | null;
}

export interface HimalayasSection {
  jobs: HimalayasJob[];
  status: HimalayasStatus;
}

export function jobStatusUrl(guid: unknown): string | null {
  if (typeof guid !== "string") return null;
  const match = GUID_PATTERN.exec(guid);
  if (!match) return null;
  return `https://himalayas.app/jobs/api/companies/${match[1]}/jobs/${match[2]}`;
}

function cleanApplicationLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "himalayas.app") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function cleanText(value: unknown, limit: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim().slice(0, limit);
  return text || null;
}

function cleanTimestamp(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  return Math.floor(value * 1000);
}

function cleanRestrictions(value: unknown): string[] | null | undefined {
  if (value === undefined || value === null) return null;
  if (!Array.isArray(value)) return undefined;
  const countries = value.filter((entry): entry is string => typeof entry === "string" && !!entry.trim()).map((entry) => entry.trim());
  return countries;
}

const payPeriods = new Map([
  ["hourly", "per hour"],
  ["weekly", "per week"],
  ["fortnightly", "per fortnight"],
  ["monthly", "per month"],
  ["annual", "per year"],
]);
const salaryNumber = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 6 });

function salaryAmount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function salaryLabel(job: Record<string, unknown>): string | null {
  const minimum = salaryAmount(job.minSalary);
  const maximum = salaryAmount(job.maxSalary);
  const currency = job.currency;
  const period = payPeriods.get(String(job.salaryPeriod ?? "annual"));
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency) || !period) return null;
  if (minimum === null) return maximum === null ? null : `Up to ${currency} ${salaryNumber.format(maximum)} ${period}`;
  if (maximum === null) return `From ${currency} ${salaryNumber.format(minimum)} ${period}`;
  if (minimum > maximum) return null;
  const low = salaryNumber.format(minimum);
  const amount = minimum === maximum ? low : `${low}–${salaryNumber.format(maximum)}`;
  return `${currency} ${amount} ${period}`;
}

/** Validate one raw API job. Returns null for anything unusable or expired. */
export function mapHimalayasJob(raw: unknown, now: number): HimalayasJob | null {
  if (!raw || typeof raw !== "object") return null;
  const job = raw as Record<string, unknown>;
  const statusUrl = jobStatusUrl(job.guid);
  const applicationLink = cleanApplicationLink(job.applicationLink);
  const title = cleanText(job.title, 200);
  const company = cleanText(job.companyName, 120);
  if (!statusUrl || !applicationLink || !title || !company) return null;
  if (job.employmentType !== "Intern") return null;
  const restrictions = cleanRestrictions(job.locationRestrictions);
  if (restrictions === undefined) return null;
  const expiresAt = cleanTimestamp(job.expiryDate);
  if (expiresAt !== null && expiresAt <= now) return null;
  return {
    key: statusUrl,
    title,
    company,
    excerpt: cleanText(job.excerpt, 280),
    pay: salaryLabel(job),
    employmentType: "Intern",
    applicationLink,
    locationRestrictions: restrictions,
    expiresAt,
    publishedAt: cleanTimestamp(job.pubDate),
  };
}

/** Empty restrictions mean explicitly worldwide; a missing field means unknown. */
export function isWorldwide(job: HimalayasJob): boolean {
  return job.locationRestrictions !== null && job.locationRestrictions.length === 0;
}

export function restrictionsMissing(job: HimalayasJob): boolean {
  return job.locationRestrictions === null;
}

export function openToIndia(job: HimalayasJob): boolean {
  if (job.locationRestrictions === null) return false;
  return job.locationRestrictions.length === 0 || job.locationRestrictions.some((country) => country.toLowerCase() === "india");
}

export function eligibilityLabel(job: HimalayasJob): string {
  if (job.locationRestrictions === null) return "Eligibility not specified";
  if (job.locationRestrictions.length === 0) return "Open worldwide";
  return `Open to applicants in ${job.locationRestrictions.join(", ")}`;
}

function employerKey(company: string, title: string): string {
  const clean = (value: string): string => value.replace(/\s+/g, " ").trim().toLowerCase();
  return clean(company) + "\u001f" + clean(title);
}

/** Drop Himalayas entries whose normalized company + title already appears in the employer feed. */
export function suppressEmployerDuplicates(jobs: HimalayasJob[], openEmployerKeys: Set<string>): HimalayasJob[] {
  return jobs.filter((job) => !openEmployerKeys.has(employerKey(job.company, job.title)));
}

export function openEmployerKeySet(listings: Array<{ employer: string; title: string }>): Set<string> {
  return new Set(listings.map((job) => employerKey(job.employer, job.title)));
}

interface RawSearchResponse {
  jobs?: unknown;
}

async function fetchJson(url: string, key: string | undefined, fetchFn: typeof fetch): Promise<{ status: number; data: unknown }> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (key) headers.Authorization = `Bearer ${key}`;
  const response = await fetchFn(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  if (response.status === 429 || response.status >= 500) return { status: response.status, data: null };
  if (!response.ok) return { status: response.status, data: null };
  try {
    return { status: response.status, data: (await response.json()) as unknown };
  } catch {
    return { status: 502, data: null };
  }
}

let cached: { until: number; section: HimalayasSection } | null = null;

export function clearHimalayasCache(): void {
  cached = null;
}

export async function fetchHimalayasSection(
  openEmployerKeys: Set<string>,
  fetchFn: typeof fetch = fetch,
  now: number = Date.now(),
): Promise<HimalayasSection> {
  if (typeof window !== "undefined") throw new Error("himalayas module is server-only");
  if (cached && now < cached.until) {
    const active = cached.section.jobs.filter((job) => job.expiresAt === null || job.expiresAt > now);
    const jobs = suppressEmployerDuplicates(active, openEmployerKeys).slice(0, MAX_SHOWN);
    return { jobs, status: { ...cached.section.status, shown: jobs.length } };
  }
  const key = process.env.HIMALAYAS_API_KEY || undefined;
  const status: HimalayasStatus = { state: "unavailable", checkedAt: now, succeededAt: null, fetched: 0, shown: 0, error: null };
  try {
    const raws: unknown[] = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const { status: code, data } = await fetchJson(`${SEARCH_URL}&page=${page}`, key, fetchFn);
      if (code === 429) {
        status.error = "Himalayas free allowance reached for now";
        cached = { until: now + FAILURE_TTL_MS, section: { jobs: [], status } };
        return { jobs: [], status };
      }
      if (code !== 200 || !data || typeof data !== "object") {
        status.error = `Himalayas API returned HTTP ${code}`;
        cached = { until: now + FAILURE_TTL_MS, section: { jobs: [], status } };
        return { jobs: [], status };
      }
      const jobs = (data as RawSearchResponse).jobs;
      if (!Array.isArray(jobs) || jobs.length === 0) break;
      raws.push(...jobs);
    }
    status.fetched = raws.length;
    const mapped = raws.map((raw) => mapHimalayasJob(raw, now)).filter((job): job is HimalayasJob => job !== null);
    // Confirm each shown job is still open with the provider's single-job endpoint.
    // Check a few extra so employer-feed duplicates do not starve the section.
    const open: HimalayasJob[] = [];
    for (const job of mapped) {
      if (open.length >= MAX_SHOWN + 6) break;
      const { status: code } = await fetchJson(job.key, key, fetchFn);
      if (code === 200) open.push(job);
    }
    const shown = suppressEmployerDuplicates(open, openEmployerKeys).slice(0, MAX_SHOWN);
    status.state = "ok";
    status.succeededAt = now;
    status.shown = shown.length;
    const section = { jobs: open, status };
    cached = { until: now + CACHE_TTL_MS, section };
    return { jobs: shown, status };
  } catch (error) {
    status.error = error instanceof Error ? error.message.slice(0, 160) : "Himalayas request failed";
    cached = { until: now + FAILURE_TTL_MS, section: { jobs: [], status } };
    return { jobs: [], status };
  }
}
