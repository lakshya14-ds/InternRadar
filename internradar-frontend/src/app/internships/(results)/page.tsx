import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowDown, ArrowUpRight, Check, ChevronDown, X } from "lucide-react";
import { InternshipFacts } from "@/components/internships/InternshipFacts";
import { LocationDropdown } from "@/components/internships/LocationDropdown";
import { InternshipFilters } from "@/components/internships/InternshipFilters";
import { advertisedBatch, advertisedPay } from "@/lib/internship-facts";
import { buildLocationIndex, locationParts, splitListingLocations } from "@/lib/location-filter";
import { internshipStatus, isIndiaEligible, providerNames, publicDate, publicDeadline, publicLocation, readPublicSnapshot, workModes } from "@/lib/public-internships";
import type { PublicInternship } from "@/lib/public-internships";
import { HIMALAYAS_BROWSE_URL, HIMALAYAS_CREDIT_URL, eligibilityLabel, fetchHimalayasSection, openEmployerKeySet, openToIndia } from "@/lib/himalayas";
import type { HimalayasJob } from "@/lib/himalayas";
import { exploreSources } from "@/lib/sources";
import { searchWithout } from "@/lib/internship-search";
import type { SearchParams } from "@/lib/internship-search";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Browse internships | InternRadar" };

const control = "discovery-field min-h-11 w-full rounded-lg px-3 py-2 text-base text-ink placeholder:text-mist md:text-sm";

function searchValue(params: SearchParams, key: string, maxLength = 100): string {
  const value = params[key];
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function listingLocations(job: PublicInternship): string[] {
  const places = job.location ? splitListingLocations(job.location) : [];
  if (places.length) return places;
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
  const locatedJobs = open.map((job) => ({
    job,
    locations: listingLocations(job).map((place) => locationParts(place, job.country)),
  }));
  const locationIndex = buildLocationIndex(locatedJobs.flatMap(({ locations }) => locations));
  const requestedLocation = locationParts(location);
  const selectedPlace = locationIndex.resolve(requestedLocation);
  const remoteOnly = requestedLocation.cityKey === "remote";
  const locationValue = remoteOnly ? "Remote" : selectedPlace?.label ?? location;
  const locationOptions = [
    { value: "", label: "All locations" },
    { value: "Remote", label: "Remote" },
    ...(location && !selectedPlace && !remoteOnly ? [{ value: location, label: location }] : []),
    ...locationIndex.options.map(({ label, aliases }) => ({ label, value: label, aliases })),
  ];
  const lastSuccess = snapshot?.sources?.reduce<string | null>((latest, source) => {
    const checked = source.last_success_at;
    return source.provider !== "weworkremotely" && checked && (!latest || Date.parse(checked) > Date.parse(latest)) ? checked : latest;
  }, null);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = locatedJobs.filter(({ job, locations }) => {
    const locationMatches = !location || (remoteOnly
      ? job.work_mode === "Remote" || locations.some((place) => place.cityKey === "remote")
      : selectedPlace
        ? locations.some((place) => locationIndex.resolve(place)?.key === selectedPlace.key)
        : publicLocation(job).toLowerCase().includes(location.toLowerCase()));
    return matchesWords(job, words) &&
      locationMatches &&
      (!mode || job.work_mode === mode) &&
      (!indiaOnly || isIndiaEligible(job));
  }).map(({ job }) => job).sort((a, b) => Date.parse(b.last_verified_at) - Date.parse(a.last_verified_at) ||
    a.title.localeCompare(b.title));

  const showRemote = (!mode || mode === "Remote") && (!location || remoteOnly || "remote".includes(location.toLowerCase()));
  const activeCriteria = [
    ...(query ? [{ key: "q", label: `“${query}”` }] : []),
    ...(location ? [{ key: "location", label: locationValue }] : []),
    ...(mode ? [{ key: "mode", label: mode }] : []),
    ...(indiaOnly ? [{ key: "india", label: "Open to applicants in India" }] : []),
  ];

  return (
    <>
      <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[2.75rem]">Browse internships</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist sm:text-base">
        Explore openings from employer job boards in India and abroad.
      </p>
      {snapshot ? (
        <>
          <InternshipFilters>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1.25fr)] md:gap-4">
              <label className="col-span-2 space-y-1 text-sm font-medium text-ink md:col-span-1">
                <span>Keyword</span>
                <input name="q" type="search" enterKeyHint="search" className={control} maxLength={100} defaultValue={query} placeholder="Role or employer" />
              </label>
              <LocationDropdown key={locationValue} options={locationOptions} value={locationValue} />
              <label className="space-y-1 text-sm font-medium text-ink">
                <span>Work mode</span>
                <select name="mode" className={control} defaultValue={mode}>
                  <option value="">Any mode</option>
                  {workModes.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm leading-snug text-mist">
                <input type="checkbox" name="india" value="1" defaultChecked={indiaOnly} className="size-4 shrink-0 accent-[#98e6d3]" />
                Open to applicants in India
              </label>
              <button className="discovery-action min-h-11 grow rounded-lg px-6 text-sm font-semibold min-[380px]:grow-0" type="submit">
                Search
              </button>
            </div>
          </InternshipFilters>
          {/* Plain anchors on purpose: the results page filters with full GET
              requests (filter form, combobox), so chips reload the same way for
              an instant URL update, loading state, scroll reset, and fresh form
              defaults. Client-side same-route navigation was observed to stall
              here (complete RSC payload received but never committed). */}
          {activeCriteria.length ? (
            <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Active filters">
              {activeCriteria.map((criterion) => (
                // eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional full GET navigation, see note above
                <a
                  key={criterion.key}
                  href={searchWithout(params, criterion.key)}
                  aria-label={`Remove ${criterion.label} filter`}
                  className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-lg border border-white/15 bg-white/5 py-1 pl-3 pr-2 text-sm text-ink transition-colors hover:bg-white/10"
                >
                  <span className="truncate">{criterion.label}</span>
                  <X aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0 text-mist" />
                </a>
              ))}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional full GET navigation, see note above */}
              <a href="/internships" className="inline-flex min-h-9 items-center rounded-sm px-2 text-sm text-mist underline underline-offset-4 hover:text-ink">Clear all</a>
            </div>
          ) : null}
          {matches.length ? (
            <>
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-base font-semibold tabular-nums text-ink">{matches.length} open {matches.length === 1 ? "internship" : "internships"}</h2>
                {showRemote ? <HimalayasJump /> : null}
              </div>
              <ul className="grid gap-3 md:grid-cols-2 md:gap-4" aria-label="Employer internship results">
                {matches.map((job) => (
                  <li key={job.id} className="discovery-result flex min-w-0 flex-col rounded-xl p-4 transition-colors hover:border-[#cfe6ff66] focus-within:border-[#cfe6ff66] md:p-5">
                    <h3 className="mb-3 break-words text-lg font-semibold leading-snug">
                      <Link href={`/internships/${job.id}`} prefetch={false} className="rounded-sm text-ink underline-offset-4 transition-colors hover:text-action hover:underline">
                        {job.title}
                      </Link>
                    </h3>
                    <InternshipFacts
                      company={job.employer}
                      location={publicLocation(job)}
                      workMode={job.work_mode}
                      pay={advertisedPay(job.stipend, job.compensation)}
                      batch={advertisedBatch(job.eligibility)}
                    />
                    <div className="mt-3 space-y-1 break-words pb-3 text-sm leading-snug text-mist">
                      <p>{job.eligibility || (isIndiaEligible(job) ? "Open to applicants in India" : "Eligibility not specified")}</p>
                      {job.deadline ? <p className="font-medium text-deadline">Apply by <time dateTime={job.deadline_date || job.deadline}>{publicDeadline(job.deadline, job.deadline_date)}</time></p> : null}
                      {job.discovered_via === "weworkremotely" && job.attribution_url ? (
                        <p>Discovered via <a href={job.attribution_url} target="_blank" rel="noopener noreferrer" className="text-action underline underline-offset-4">We Work Remotely</a></p>
                      ) : null}
                    </div>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-white/10 pt-3">
                      <div className="flex min-w-0 flex-[1_1_10rem] items-start gap-1.5 text-xs leading-relaxed text-mist">
                        <Check aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0 text-[#a9e7ce]" />
                        <p>Link checked <time className="tabular-nums" dateTime={job.last_verified_at}>{publicDate(job.last_verified_at)}</time> <span aria-hidden="true">·</span> {providerNames[job.provider]}</p>
                      </div>
                      <a
                        href={`/internships/${job.id}/apply`}
                        aria-label={`Apply for ${job.title} at ${job.employer}`}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-[#98e6d3]/25 bg-[#98e6d3]/10 px-3 text-sm font-semibold text-[#b6eddb] transition-colors hover:bg-[#98e6d3]/20"
                      >
                        Apply <ArrowUpRight aria-hidden="true" strokeWidth={1.75} className="size-4" />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="discovery-result rounded-xl p-5">
              <h2 className="font-semibold text-ink">{open.length ? "No employer listings match these filters" : "No currently verified employer listings"}</h2>
              {open.length ? (
                <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional full GET navigation */}
                  <a href="/internships" className="text-action underline underline-offset-4">Clear filters</a>
                  <Link href="/programs" className="text-action underline underline-offset-4">Browse programs</Link>
                  {showRemote ? <HimalayasJump /> : null}
                </div>
              ) : <p className="mt-2 text-sm text-mist">Check back after the next feed refresh. {showRemote ? <HimalayasJump /> : <Link href="/programs" className="text-action underline underline-offset-4">Browse programs</Link>}</p>}
            </div>
          )}
          {snapshot.sources?.length ? (
            <details className="discovery-result group mt-8 rounded-xl">
              <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span className="text-sm font-medium text-ink">Employer source status</span>
                {lastSuccess ? <span className="text-xs text-mist">Last refresh <time className="tabular-nums" dateTime={lastSuccess}>{publicDate(lastSuccess)}</time></span> : null}
                <ChevronDown aria-hidden="true" strokeWidth={1.5} className="ml-auto size-4 shrink-0 text-mist group-open:rotate-180" />
              </summary>
              <ul className="grid gap-x-6 border-t border-white/10 px-4 sm:grid-cols-2" aria-label="Employer source checks">
                {snapshot.sources.map((source) => (
                  <li key={`${source.provider}/${source.board}`} className="min-w-0 break-words border-b border-white/10 py-3 last:border-b-0">
                    <p className="text-sm font-semibold text-ink">
                      {source.employer} <span className="font-normal text-mist">· {source.outcome === "success" ? "Check completed" : "Refresh failed"}</span>
                    </p>
                    <p className="mt-1 text-xs tabular-nums text-mist">
                      Checked <time dateTime={source.checked_at}>{publicDate(source.checked_at)}</time>
                      {source.last_success_at ? <> · Last success <time dateTime={source.last_success_at}>{publicDate(source.last_success_at)}</time></> : null}
                    </p>
                    <p className="mt-1 text-xs tabular-nums text-mist">
                      {source.fetched} fetched · {source.candidates ?? 0} internship candidates · {source.accepted} verified
                    </p>
                    {source.error ? <p className="mt-1 text-xs text-mist">Error: {source.error}</p> : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </>
      ) : (
        <div className="discovery-result mt-5 rounded-xl p-5">
          <h2 className="font-semibold text-ink">Employer listings are temporarily unavailable</h2>
          <p className="mt-2 text-sm text-mist">Please try again later. You can still <Link href="/programs" className="text-action underline underline-offset-4">browse programs</Link>.</p>
          {showRemote ? <p className="mt-2"><HimalayasJump /></p> : null}
        </div>
      )}

      <section aria-labelledby="internship-sources-title" className="mt-10">
        <h2 id="internship-sources-title" className="text-xl font-medium tracking-tight text-ink">More places to look</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">
          These links open other internship platforms. Their listings are separate from the results above.
        </p>
        <ul className="mt-4 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {exploreSources.map((source) => (
            <li key={source.name} className="min-w-0 border-t border-white/15 py-4">
              <h3 className="text-[15px] font-semibold text-ink">{source.name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-mist">{source.blurb}</p>
              <a href={source.href} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-action underline-offset-4 hover:underline">
                {source.linkLabel} <ArrowUpRight aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {showRemote ? (
        <div id="himalayas-internships" tabIndex={-1} className="mt-10 scroll-mt-4 rounded-sm">
          <Suspense fallback={<p role="status" className="text-sm text-mist">Loading remote internships via Himalayas…</p>}>
            <HimalayasResults employerKeys={openEmployerKeySet(open)} words={words} indiaOnly={indiaOnly} />
          </Suspense>
        </div>
      ) : null}
    </>
  );
}

function HimalayasJump() {
  return (
    <a href="#himalayas-internships" className="inline-flex items-center gap-1 rounded-sm text-sm text-action underline underline-offset-4">
      Remote listings via Himalayas <ArrowDown aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0" />
    </a>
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
    <section aria-labelledby="himalayas-title">
      <h2 id="himalayas-title" className="text-xl font-medium tracking-tight text-ink">Remote internships via Himalayas</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">
        These listings come from <a href={HIMALAYAS_CREDIT_URL} target="_blank" rel="noopener noreferrer" className="text-action underline underline-offset-4">Himalayas</a>. Check each listing for where you can apply from.
      </p>
      {himalayas.status.state === "ok" ? (
        <>
          {himalayasMatches.length ? (
            <ul className="mt-4 grid gap-3 md:grid-cols-2 md:gap-4">
              {himalayasMatches.map((job) => (
                <li key={job.key} className="discovery-result flex min-w-0 flex-col gap-2 break-words rounded-xl p-4 md:p-5">
                  <h3 className="text-lg font-semibold leading-snug text-ink">{job.title}</h3>
                  <InternshipFacts company={job.company} location="Remote" pay={job.pay} batch={advertisedBatch(job.excerpt)} />
                  {job.excerpt ? <p className="text-sm leading-relaxed text-mist">{job.excerpt}</p> : null}
                  <p className="text-sm text-mist">{eligibilityLabel(job)}</p>
                  <p className="mt-auto border-t border-white/10 pt-2">
                    <a href={job.applicationLink} className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-action underline underline-offset-4 hover:text-ink">
                      Apply via Himalayas <ArrowUpRight aria-hidden="true" strokeWidth={1.5} className="size-4" />
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="discovery-result mt-4 rounded-xl p-4 text-sm text-mist">No Himalayas internships match the current filters.</p>
          )}
        </>
      ) : (
        <div className="discovery-result mt-4 rounded-xl p-4">
          <p className="text-sm text-mist">Himalayas listings are temporarily unavailable here.</p>
          <a href={HIMALAYAS_BROWSE_URL} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center gap-2 text-sm font-medium text-action underline underline-offset-4">
            Browse on Himalayas <ArrowUpRight aria-hidden="true" strokeWidth={1.5} className="size-4" />
          </a>
        </div>
      )}
    </section>
  );
}
