import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { LocationDropdown } from "@/components/internships/LocationDropdown";
import { InternshipFilters } from "@/components/internships/InternshipFilters";
import { locationParts } from "@/lib/location-filter";
import { internshipStatus, isIndiaEligible, providerNames, publicDate, publicDeadline, publicLocation, readPublicSnapshot, workModes } from "@/lib/public-internships";
import type { PublicInternship } from "@/lib/public-internships";
import { HIMALAYAS_BROWSE_URL, HIMALAYAS_CREDIT_URL, eligibilityLabel, fetchHimalayasSection, openEmployerKeySet, openToIndia } from "@/lib/himalayas";
import type { HimalayasJob } from "@/lib/himalayas";
import { exploreSources } from "@/lib/sources";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Browse internships | InternRadar" };

type SearchParams = Record<string, string | string[] | undefined>;
const control = "w-full rounded-lg border border-white/15 bg-[#141120] px-3 py-2.5 text-sm text-white";

function searchValue(params: SearchParams, key: string, maxLength = 100): string {
  const value = params[key];
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function listingLocations(job: PublicInternship): string[] {
  const places = job.location?.split(/;|\s+[•/|]\s+/).map((place) => place.trim()).filter(Boolean);
  if (places?.length) return places;
  return job.country ? [publicLocation(job)] : [];
}

function matchesWords(job: PublicInternship, words: string[]): boolean {
  const jobLocation = publicLocation(job).toLowerCase();
  const text = [job.title, job.employer, jobLocation, job.work_mode].join(" ").toLowerCase();
  return words.every((word) => text.includes(word));
}

function matchesHimalayas(job: HimalayasJob, words: string[], indiaOnly: boolean): boolean {
  if (indiaOnly && !openToIndia(job)) return false;
  const text = [job.title, job.company].join(" ").toLowerCase();
  return words.every((word) => text.includes(word));
}

export default async function InternshipsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [snapshot, params] = await Promise.all([readPublicSnapshot(), searchParams]);
  const query = searchValue(params, "q");
  const location = searchValue(params, "location", 400);
  const requestedMode = searchValue(params, "mode");
  const mode = workModes.find((value) => value === requestedMode) ?? "";
  const indiaOnly = searchValue(params, "india") === "1";
  const now = Date.now();
  const open = snapshot?.listings.filter((job) => internshipStatus(job, now) === "open") ?? [];
  const places = new Map<string, { label: string; aliases: Set<string> }>();
  const locatedJobs = open.map((job) => ({
    job,
    locations: listingLocations(job).map((location) => {
      const { label, alias } = locationParts(location);
      const key = label.toLowerCase();
      if (key && key !== "remote") {
        const place = places.get(key) ?? { label, aliases: new Set<string>() };
        place.aliases.add(alias);
        places.set(key, place);
      }
      return key;
    }),
  }));
  const selectedKey = locationParts(location).label.toLowerCase();
  const selectedPlace = places.get(selectedKey);
  const remoteOnly = location.toLowerCase() === "remote";
  const locationOptions = [
    { value: "", label: "All locations" },
    { value: "Remote", label: "Remote" },
    ...(location && !selectedPlace && !remoteOnly ? [{ value: location, label: location }] : []),
    ...[...places.values()].sort((a, b) => a.label.localeCompare(b.label))
      .map(({ label, aliases }) => ({ label, value: label, aliases: [...aliases] })),
  ];
  const locationValue = remoteOnly ? "Remote" : selectedPlace?.label ?? location;
  const lastSuccess = snapshot?.sources?.reduce<string | null>((latest, source) => {
    const checked = source.last_success_at;
    return source.provider !== "weworkremotely" && checked && (!latest || Date.parse(checked) > Date.parse(latest)) ? checked : latest;
  }, null);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = locatedJobs.filter(({ job, locations }) => {
    const locationMatches = !location || (remoteOnly
      ? job.work_mode === "Remote" || locations.includes("remote")
      : selectedPlace
        ? locations.includes(selectedKey)
        : publicLocation(job).toLowerCase().includes(location.toLowerCase()));
    return matchesWords(job, words) &&
      locationMatches &&
      (!mode || job.work_mode === mode) &&
      (!indiaOnly || isIndiaEligible(job));
  }).map(({ job }) => job).sort((a, b) => Date.parse(b.last_verified_at) - Date.parse(a.last_verified_at) ||
    a.title.localeCompare(b.title));

  const showRemote = (!mode || mode === "Remote") && (!location || "remote".includes(location.toLowerCase()));

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Browse internships</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
        Search internships from official employer job boards in India and abroad.
      </p>
      {lastSuccess ? (
        <p className="mt-2 text-sm text-slate-300">Latest successful employer refresh: <time dateTime={lastSuccess}>{publicDate(lastSuccess)}</time></p>
      ) : null}
      {snapshot ? (
        <>
          <InternshipFilters>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-end">
              <label className="space-y-1.5 text-sm font-medium">
                <span>Keyword</span>
                <input name="q" type="search" className={control} maxLength={100} defaultValue={query} placeholder="Role or employer" />
              </label>
              <LocationDropdown key={locationValue} options={locationOptions} value={locationValue} />
              <label className="space-y-1.5 text-sm font-medium">
                <span>Work mode</span>
                <select name="mode" className={control} defaultValue={mode}>
                  <option value="">Any mode</option>
                  {workModes.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              <button className="rounded-lg bg-electric-blue px-5 py-2.5 text-sm font-bold text-background hover:bg-blue-400" type="submit">
                Search
              </button>
            </div>
            <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-200">
              <input type="checkbox" name="india" value="1" defaultChecked={indiaOnly} className="h-4 w-4 accent-[#006eff]" />
              Open to applicants in India
            </label>
          </InternshipFilters>
          {matches.length ? (
            <>
              <p className="mb-4 text-sm text-slate-300">{matches.length} open {matches.length === 1 ? "internship" : "internships"}</p>
              <ul className="grid gap-4 md:grid-cols-2">
                {matches.map((job) => (
                  <li key={job.id} className="flex min-w-0 flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-5">
                    <h2 className="text-lg font-semibold leading-snug">
                      <Link href={`/internships/${job.id}`} prefetch={false} className="inline-flex gap-2 hover:text-blue-300">
                        {job.title}
                        <ArrowUpRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-electric-blue" />
                      </Link>
                    </h2>
                    <p className="text-sm text-slate-200">{job.employer} <span aria-hidden="true">·</span> {publicLocation(job)}</p>
                    {job.work_mode ? <p className="text-sm text-slate-300">{job.work_mode}</p> : null}
                    {job.stipend ? <p className="text-sm text-slate-300">{job.stipend}</p> : null}
                    {job.compensation ? <p className="text-sm text-slate-300">{job.compensation}</p> : null}
                    {job.deadline ? <p className="text-sm text-slate-300">Apply by <time dateTime={job.deadline_date || job.deadline}>{publicDeadline(job.deadline, job.deadline_date)}</time></p> : null}
                    <p className="text-sm text-slate-300">{job.eligibility || "Eligibility not specified"}</p>
                    {job.discovered_via === "weworkremotely" && job.attribution_url ? (
                      <p className="text-sm text-slate-300">Discovered via <a href={job.attribution_url} target="_blank" rel="noopener noreferrer" className="text-blue-300 underline">We Work Remotely</a></p>
                    ) : null}
                    <p className="mt-auto border-t border-white/10 pt-3 text-xs text-slate-300">
                      {providerNames[job.provider]} <span aria-hidden="true">·</span> Link checked <time dateTime={job.last_verified_at}>{publicDate(job.last_verified_at)}</time>
                    </p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="rounded-xl border border-white/10 p-6">
              <h2 className="font-semibold">{open.length ? "No internships match your search" : "No currently verified internships"}</h2>
              {open.length ? <Link href="/internships" className="mt-2 inline-block text-sm text-blue-300 underline">Clear filters</Link> :
                <p className="mt-2 text-sm text-slate-300">Check back after the next feed refresh.</p>}
            </div>
          )}
          {snapshot.sources?.length ? (
            <section aria-label="Employer source status" className="mt-10">
              <h2 className="text-lg font-semibold">Source status</h2>
              <ul className="mt-3 grid gap-3 text-xs text-slate-300 sm:grid-cols-2">
                {snapshot.sources.map((source) => (
                  <li key={`${source.provider}/${source.board}`} className="rounded-xl border border-white/10 p-4">
                    <p className="text-sm font-semibold text-white">
                      {source.employer} <span aria-hidden="true">·</span> {source.outcome === "success" ? "Live" : "Issue"}
                    </p>
                    <p className="mt-1">
                      Checked <time dateTime={source.checked_at}>{publicDate(source.checked_at)}</time>
                      {source.last_success_at ? <> · Last success <time dateTime={source.last_success_at}>{publicDate(source.last_success_at)}</time></> : null}
                    </p>
                    <p className="mt-1">
                      {source.fetched} fetched · {source.candidates ?? 0} internship candidates · {source.accepted} verified
                    </p>
                    {source.error ? <p className="mt-1">Error: {source.error}</p> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <p className="mt-8 rounded-xl border border-white/10 p-5 text-slate-200">The internship feed is temporarily unavailable. Please try again later.</p>
      )}

      <section aria-label="Explore more internship sources" className="mt-12">
        <h2 className="text-2xl font-bold tracking-tight">Explore more internship sources</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
          More places to look. Portal links open the platform directly and are never counted as verified listings.
        </p>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {exploreSources.map((source) => (
            <li key={source.name} className="flex min-w-0 flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <h3 className="font-semibold">{source.name}</h3>
              <p className="text-sm text-slate-300">{source.blurb}</p>
              <a href={source.href} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-semibold text-blue-300 hover:underline">
                {source.linkLabel} <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {showRemote ? (
        <Suspense fallback={<p role="status" className="mt-10 text-sm text-slate-300">Loading remote internships via Himalayas…</p>}>
          <HimalayasResults employerKeys={openEmployerKeySet(open)} words={words} indiaOnly={indiaOnly} />
        </Suspense>
      ) : null}
    </>
  );
}

async function HimalayasResults({ employerKeys, words, indiaOnly }: {
  employerKeys: Set<string>;
  words: string[];
  indiaOnly: boolean;
}) {
  const himalayas = await fetchHimalayasSection(employerKeys);
  const himalayasMatches = himalayas.jobs.filter((job) => matchesHimalayas(job, words, indiaOnly));
  return (
    <section aria-label="Remote internships via Himalayas" className="mt-10">
      <h2 className="text-2xl font-bold tracking-tight">Remote internships via Himalayas</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
        Sourced from <a href={HIMALAYAS_CREDIT_URL} target="_blank" rel="noopener noreferrer" className="text-blue-300 underline">Himalayas</a> via
        their official remote jobs API. Applications go through the provider&apos;s application link.
      </p>
      {himalayas.status.state === "ok" ? (
        <>
          <p className="mb-4 mt-4 text-sm text-slate-300">
            {himalayasMatches.length} remote {himalayasMatches.length === 1 ? "internship" : "internships"} via Himalayas
          </p>
          {himalayasMatches.length ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {himalayasMatches.map((job) => (
                <li key={job.key} className="flex min-w-0 flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-5">
                  <h3 className="text-lg font-semibold leading-snug">{job.title}</h3>
                  <p className="text-sm text-slate-200">{job.company} <span aria-hidden="true">·</span> Remote</p>
                  {job.excerpt ? <p className="text-sm text-slate-300">{job.excerpt}</p> : null}
                  <p className="text-sm text-slate-300">{eligibilityLabel(job)}</p>
                  <p className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                    <a href={job.applicationLink} className="inline-flex items-center gap-2 rounded-lg bg-electric-blue px-4 py-2 text-sm font-bold text-background hover:bg-blue-400">
                      Apply via Himalayas <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                    </a>
                    <span className="text-xs text-slate-300">via Himalayas</span>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-white/10 p-5 text-sm text-slate-300">No Himalayas internships match the current filters.</p>
          )}
        </>
      ) : (
        <div className="mt-4 rounded-xl border border-white/10 p-5">
          <p className="text-sm text-slate-200">
            Himalayas listings are unavailable right now{himalayas.status.error ? ` (${himalayas.status.error})` : ""}.
          </p>
          <a href={HIMALAYAS_BROWSE_URL} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-blue-300 hover:underline">
            Browse on Himalayas <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
      )}
    </section>
  );
}
