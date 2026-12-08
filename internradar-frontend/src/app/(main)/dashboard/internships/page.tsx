"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, X, Loader2, Briefcase, Bell, Check, ExternalLink } from "lucide-react";
import { subDays } from "date-fns";
import { useSession } from "next-auth/react";
import { internshipsApi, usersApi } from "@/lib/api";
import { InternshipCard } from "@/components/internships/InternshipCard";
import { FilterSidebar } from "@/components/internships/FilterSidebar";
import { cn, timeAgo } from "@/lib/utils";

import type { Filters } from "@/components/internships/FilterSidebar";
import type { Internship } from "@/types";

const DEFAULT_FILTERS: Filters = { category: "", source: "", remote: null, period: "all" };

function InternshipCardSkeleton() {
  return (
    <div className="relative h-[260px] overflow-hidden rounded-2xl border border-line bg-surface p-5">
      <div className="mb-4 flex items-start justify-between">
        <div className="h-12 w-12 rounded-xl border border-line bg-raised" />
        <div className="h-5 w-20 rounded-full bg-raised" />
      </div>
      <div className="mb-2 h-4 w-24 rounded bg-raised" />
      <div className="mb-4 h-6 w-48 rounded bg-raised" />
      <div className="mb-4 h-4 w-32 rounded bg-raised" />
      <div className="mt-auto h-9 w-full rounded-xl bg-raised" />
    </div>
  );
}

export default function InternshipsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session } = useSession();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    ...DEFAULT_FILTERS,
    category: searchParams.get("category") || "",
  });
  const [quickFilter, setQuickFilter] = useState("all");
  const [selectedJob, setSelectedJob] = useState<Internship | null>(null);

  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [frequency, setFrequency] = useState("daily");
  const [isSavingSearch, setIsSavingSearch] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Synchronize URL search parameters with component state
  useEffect(() => {
    const categoryParam = searchParams.get("category") || "";
    const qParam = searchParams.get("q") || "";
    setFilters((prev) => {
      if (prev.category !== categoryParam) {
        return { ...prev, category: categoryParam };
      }
      return prev;
    });
    setQuery(qParam);
  }, [searchParams]);

  const searchArgs = useMemo(() => {
    const args: Record<string, string | boolean | undefined> = {};
    if (query) args.q = query;
    if (filters.category) args.category = filters.category;
    if (filters.source) args.source = filters.source;
    if (filters.remote !== null) args.remote = true;
    const period = filters.period;
    if (period === "24h") args.posted_after = subDays(new Date(), 1).toISOString();
    if (period === "7d") args.posted_after = subDays(new Date(), 7).toISOString();
    return args;
  }, [query, filters]);

  const hasSearch = Object.keys(searchArgs).length > 0;
  const PAGE_SIZE = 24;

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["internships", "infinite", searchArgs],
    queryFn: ({ pageParam }) => {
      const page = pageParam as number;
      if (hasSearch) {
        return internshipsApi.search({ ...searchArgs, page, page_size: PAGE_SIZE });
      }
      return internshipsApi.list(page, PAGE_SIZE);
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) =>
      lastPage.results.length >= PAGE_SIZE ? allPages.length + 1 : undefined,
  });

  const internships = useMemo(() => {
    return data?.pages.flatMap(p => p.results) ?? [];
  }, [data?.pages]);
  const totalOpportunities = data?.pages[0]?.total ?? 0;

  const filteredInternships = useMemo(() => {
    if (quickFilter === "all") return internships;
    if (quickFilter === "added_today") {
      const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
      return internships.filter(item => {
        const time = item.scraped_at ? new Date(item.scraped_at).getTime() : 0;
        return time >= twentyFourHoursAgo;
      });
    }
    if (quickFilter === "ats") {
      return internships.filter(item => ["greenhouse", "lever", "ashby", "workday", "smartrecruiters", "icims", "taleo", "successfactors", "jobvite", "bamboohr"].includes(item.source.toLowerCase()));
    }
    if (quickFilter === "startups") {
      return internships.filter(item => item.company_type === "startup" || ["yc", "wellfound", "simplify", "ripplematch", "handshake", "huzzle"].includes(item.source.toLowerCase()));
    }
    if (quickFilter === "iit_nit") {
      return internships.filter(item => ["iit_portal", "nit_portal"].includes(item.source.toLowerCase()) || item.tags?.some(t => ["iit", "nit"].includes(t.toLowerCase())));
    }
    if (quickFilter === "mncs") {
      return internships.filter(item => item.company_type === "mnc" || item.company_type === "enterprise");
    }
    if (quickFilter === "platforms") {
      return internships.filter(item => ["greenhouse", "lever", "ashby", "workday", "smartrecruiters", "icims", "taleo", "successfactors", "jobvite", "bamboohr", "yc", "wellfound", "simplify", "ripplematch", "handshake", "huzzle"].includes(item.source.toLowerCase()));
    }
    return internships;
  }, [internships, quickFilter]);

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    router.push(url.pathname + url.search);
  }, [query, router]);

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setQuery("");
    const url = new URL(window.location.href);
    url.searchParams.delete("q");
    url.searchParams.delete("category");
    router.push(url.pathname);
  };

  const hasActiveFilters = filters.category || filters.source || filters.remote !== null || filters.period !== "all";

  return (
    <div className="relative mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="mb-0.5 text-2xl font-semibold tracking-tight text-ink md:text-3xl">Explore internships</h1>
          <p className="text-xs font-medium text-mist">
            {filteredInternships.length > 0
              ? `${quickFilter === "all" ? totalOpportunities : filteredInternships.length} active opportunities found`
              : isLoading
                ? "Loading internships…"
                : "No opportunities found"}
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <form onSubmit={handleSearch} className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by role, employer, or tech stack"
            aria-label="Search internships"
            className="w-full rounded-xl border border-line bg-raised py-3 pl-11 pr-10 text-sm text-ink placeholder:text-faint"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="rounded-xl bg-action px-5 py-3 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]"
        >
          Search
        </button>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          aria-expanded={showFilters}
          aria-label="Toggle filters"
          className={`rounded-xl border px-3.5 py-3 text-xs font-semibold transition-colors ${
            hasActiveFilters || showFilters
              ? "border-action/40 bg-action/10 text-action"
              : "border-line bg-raised text-mist hover:text-ink"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      </form>

      {/* Save Search Alert Panel */}
      {session?.accessToken && (hasActiveFilters || query) && (
        <div className="relative rounded-2xl border border-line bg-surface p-4">
          {!showSaveDialog ? (
            <button
              type="button"
              onClick={() => {
                setShowSaveDialog(true);
                setSaveName(query ? `Alerts for "${query}"` : "My Custom Alert");
              }}
              className="inline-flex items-center gap-2 text-xs font-semibold text-action transition-colors hover:text-ink"
            >
              <Bell className="h-4 w-4" /> Save this search and get email alerts
            </button>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!session?.accessToken || !saveName.trim()) return;
                setIsSavingSearch(true);
                try {
                  await usersApi.createSavedSearch(session.accessToken, {
                    name: saveName.trim(),
                    query_params: searchArgs,
                    frequency,
                  });
                  setSaveSuccess(true);
                  setTimeout(() => {
                    setSaveSuccess(false);
                    setShowSaveDialog(false);
                    setSaveName("");
                  }, 2000);
                } catch (err) {
                  console.error("Failed to save search", err);
                } finally {
                  setIsSavingSearch(false);
                }
              }}
              className="flex w-full flex-col items-end gap-3 sm:flex-row sm:items-center"
            >
              <div className="w-full flex-1">
                <label className="mb-1.5 block text-xs font-medium text-ink">Search alert title</label>
                <input
                  type="text"
                  required
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="e.g. Software engineering remote alerts"
                  className="w-full rounded-xl border border-line bg-raised px-3.5 py-2.5 text-xs text-ink placeholder:text-faint"
                />
              </div>
              <div className="w-full sm:w-auto">
                <label className="mb-1.5 block text-xs font-medium text-ink">Alert frequency</label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full rounded-xl border border-line bg-raised px-3 py-2.5 text-xs font-medium text-ink"
                >
                  <option value="instant">Instant notification</option>
                  <option value="daily">Daily summary</option>
                  <option value="weekly">Weekly digest</option>
                </select>
              </div>
              <div className="mt-2 flex w-full shrink-0 justify-end gap-2 sm:mt-0 sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShowSaveDialog(false)}
                  className="rounded-xl border border-line bg-raised px-4 py-2.5 text-xs font-semibold text-mist transition-colors hover:border-line-strong hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingSearch || saveSuccess}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-action px-4 py-2.5 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF] disabled:opacity-60"
                >
                  {isSavingSearch ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : saveSuccess ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Bell className="h-3.5 w-3.5" />
                  )}
                  {isSavingSearch ? "Saving..." : saveSuccess ? "Alert configured" : "Create search alert"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Quick Filter Tabs */}
      <div className="custom-scrollbar flex flex-wrap gap-2 overflow-x-auto pb-2">
        {[
          { id: "all", label: "All opportunities" },
          { id: "added_today", label: "Added today" },
          { id: "ats", label: "Top ATS openings" },
          { id: "startups", label: "Startup roles" },
          { id: "iit_nit", label: "IITs / NITs portal" },
          { id: "mncs", label: "Tech MNCs" },
          { id: "platforms", label: "Top platforms" }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setQuickFilter(tab.id)}
            aria-pressed={quickFilter === tab.id}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              quickFilter === tab.id
                ? "bg-action text-action-ink"
                : "border border-line bg-raised text-mist hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="relative flex flex-col items-start gap-6 lg:flex-row">
        {/* Filter Sidebar container */}
        {showFilters && (
          <div className="sticky top-20 w-full shrink-0 overflow-hidden rounded-2xl border border-line bg-surface p-5 lg:w-[230px]">
            <FilterSidebar filters={filters} onChange={setFilters} onReset={resetFilters} />
          </div>
        )}

        {/* Results Catalog */}
        <div className="z-10 min-w-0 w-full flex-1">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <InternshipCardSkeleton key={i} />
              ))}
            </div>
          ) : !internships?.length ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-20 text-center">
              <Briefcase className="mb-4 h-12 w-12 text-faint opacity-40" />
              <h3 className="mb-1 text-sm font-semibold text-ink">No opportunities found</h3>
              <p className="mb-6 max-w-xs text-xs font-medium leading-relaxed text-mist">
                We couldn&apos;t locate any listings matching your queries. Adjust filters to search broader scopes.
              </p>
              {(hasActiveFilters || query) && (
                <button
                  onClick={resetFilters}
                  className="rounded-xl border border-line bg-raised px-5 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-line-strong"
                >
                  Clear filters and search
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {filteredInternships.map((internship) => (
                  <InternshipCard
                    key={internship._id || internship.external_id}
                    internship={internship}
                    onPreviewClick={() => setSelectedJob(internship)}
                  />
                ))}
              </div>

              {hasNextPage && (
                <div className="mt-8 flex justify-center">
                  <button
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="inline-flex items-center gap-2 rounded-xl bg-action px-6 py-3 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isFetchingNextPage ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading more roles…
                      </>
                    ) : (
                      <>
                        <Briefcase className="h-4 w-4" /> Load more opportunities
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Backdrop overlay for detail preview panel */}
      {selectedJob && (
        <div
          className="fixed inset-0 z-50 bg-black/70"
          onClick={() => setSelectedJob(null)}
        />
      )}

      {/* Side Preview Panel Drawer */}
      <div
        className={cn(
          "fixed right-0 top-0 z-[60] flex h-full w-full flex-col border-l border-line bg-surface shadow-2xl transition-transform duration-300 ease-out md:w-[450px]",
          selectedJob ? "translate-x-0" : "translate-x-full"
        )}
      >
        {selectedJob && (
          <div className="flex h-full flex-col text-ink">
            <div className="flex items-center justify-between border-b border-line p-6">
              <h2 className="text-base font-semibold text-ink">Internship details</h2>
              <button
                onClick={() => setSelectedJob(null)}
                aria-label="Close details"
                className="rounded-lg p-1 text-mist transition-colors hover:bg-white/5 hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="custom-scrollbar flex-1 space-y-8 overflow-y-auto p-6 md:p-8">
              <div className="flex items-center gap-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-white p-3">
                  <img
                    src={selectedJob.company_logo || `https://logo.clearbit.com/${selectedJob.company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`}
                    alt=""
                    className="h-full w-full object-contain"
                    onError={(e) => {
                      const parent = (e.target as HTMLElement).parentElement;
                      if (parent) {
                        parent.innerHTML = `<span class="text-xl font-bold text-action">${selectedJob.company[0]?.toUpperCase() || "I"}</span>`;
                        parent.className = "w-20 h-20 rounded-2xl bg-action/10 border border-line flex items-center justify-center shrink-0";
                      }
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <h1 className="text-lg font-semibold leading-tight text-ink">{selectedJob.title}</h1>
                  <p className="mt-1.5 text-xs font-semibold text-action">{selectedJob.company}</p>
                  <p className="mt-1 font-mono text-[11px] text-faint">{timeAgo(selectedJob.posted_at || selectedJob.scraped_at)}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-line bg-raised px-4 py-3 text-center">
                  <p className="mb-1 text-[11px] font-semibold text-faint">Compensation</p>
                  <p className="text-xs font-semibold text-ink">{selectedJob.stipend || selectedJob.salary || "Undisclosed"}</p>
                </div>
                <div className="rounded-xl border border-line bg-raised px-4 py-3 text-center">
                  <p className="mb-1 text-[11px] font-semibold text-faint">Duration</p>
                  <p className="text-xs font-semibold text-ink">{selectedJob.duration || "Not specified"}</p>
                </div>
              </div>

              {selectedJob.description ? (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-faint">About the role</h3>
                  <p className="text-sm font-medium leading-relaxed text-mist">
                    {selectedJob.description}
                  </p>
                </div>
              ) : null}

              {selectedJob.skills?.length ? (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-faint">Skills</h3>
                  <ul className="flex flex-wrap gap-1.5">
                    {selectedJob.skills.map((skill) => (
                      <li key={skill} className="rounded-md border border-line bg-raised px-2 py-0.5 text-[11px] font-semibold text-mist">
                        {skill}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-faint">Location</dt>
                  <dd className="mt-0.5 font-medium text-mist">{selectedJob.location || "Not specified"}{selectedJob.remote ? " · Remote" : ""}</dd>
                </div>
                {selectedJob.employment_type ? (
                  <div>
                    <dt className="text-xs font-semibold text-faint">Employment type</dt>
                    <dd className="mt-0.5 font-medium text-mist">{selectedJob.employment_type}</dd>
                  </div>
                ) : null}
                {selectedJob.experience_level ? (
                  <div>
                    <dt className="text-xs font-semibold text-faint">Experience level</dt>
                    <dd className="mt-0.5 font-medium text-mist">{selectedJob.experience_level}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            <div className="flex gap-4 border-t border-line bg-surface p-6">
              <a
                href={selectedJob.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-action py-3 text-center text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]"
              >
                <span>Apply now</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
