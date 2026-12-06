"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Search, SlidersHorizontal, X, Loader2, Briefcase, Zap, Sparkles, Bell, Check, Terminal, ExternalLink } from "lucide-react";
import { subDays } from "date-fns";
import { useSession } from "next-auth/react";
import { internshipsApi, usersApi } from "@/lib/api";
import { InternshipCard } from "@/components/internships/InternshipCard";
import { FilterSidebar } from "@/components/internships/FilterSidebar";
import { cn } from "@/lib/utils";

import type { Filters } from "@/components/internships/FilterSidebar";
import type { Internship } from "@/types";

const DEFAULT_FILTERS: Filters = { category: "", source: "", remote: null, period: "all" };

function InternshipCardSkeleton() {
  return (
    <div className="bg-[#0a080f]/40 border border-white/5 rounded-2xl p-5 glass h-[260px] relative overflow-hidden shimmer-shimmer">
      <div className="flex items-start justify-between mb-4">
        <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/5" />
        <div className="w-20 h-5 rounded-full bg-white/5" />
      </div>
      <div className="h-4 w-24 bg-white/5 rounded mb-2" />
      <div className="h-6 w-48 bg-white/5 rounded mb-4" />
      <div className="h-4 w-32 bg-white/5 rounded mb-4" />
      <div className="mt-auto h-9 w-full bg-white/5 rounded-xl" />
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
    if (quickFilter === "verified") {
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
    <div className="space-y-6 max-w-7xl mx-auto relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-electric-blue/10 border border-electric-blue/20 text-electric-blue text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5 text-electric-blue" /> Catalog Feed
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-0.5">Explore Internships</h1>
          <p className="text-on-surface-variant text-xs font-semibold">
            {filteredInternships.length > 0
              ? `${quickFilter === "all" ? totalOpportunities : filteredInternships.length} active opportunities found`
              : isLoading
                ? "Analyzing ATS career portal data..."
                : "No opportunities found"}
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <form onSubmit={handleSearch} className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-electric-blue/60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by role name, employer keyword, or tech stack..."
            className="w-full pl-11 pr-10 py-3 bg-[#0a0f34]/60 border border-border-glass rounded-xl text-xs placeholder:text-on-surface-variant/40 text-white focus:outline-none focus:border-electric-blue/40 glass"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="px-5 py-3 bg-gradient-to-r from-electric-blue to-soft-violet hover:from-blue-600 hover:to-violet-600 text-white rounded-xl text-xs font-bold shadow-lg shadow-electric-blue/20 transition-all focus:outline-none"
        >
          Search Database
        </button>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          className={`px-3.5 py-3 rounded-xl text-xs font-bold border transition-all focus:outline-none ${
            hasActiveFilters || showFilters
              ? "bg-[#006eff]/10 border-electric-blue/30 text-electric-blue"
              : "bg-[#0a0f34]/60 border-border-glass text-on-surface-variant hover:text-white"
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </form>

      {/* Save Search Alert Panel */}
      {session?.accessToken && (hasActiveFilters || query) && (
        <div className="bg-surface-container/20 border border-border-glass rounded-2xl p-4 glass relative z-20">
          {!showSaveDialog ? (
            <button
              type="button"
              onClick={() => {
                setShowSaveDialog(true);
                setSaveName(query ? `Alerts for "${query}"` : "My Custom Alert");
              }}
              className="inline-flex items-center gap-2 text-xs font-bold text-electric-blue hover:text-white transition-colors focus:outline-none"
            >
              <Bell className="w-4 h-4" /> Save this search query & configure email alerts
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
              className="flex flex-col sm:flex-row items-end sm:items-center gap-3 w-full"
            >
              <div className="flex-1 w-full">
                <label className="block text-[9px] font-bold text-on-surface-variant uppercase tracking-wider mb-1.5 font-label-mono">Search Alert Title</label>
                <input
                  type="text"
                  required
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="e.g. Software engineering remote alerts"
                  className="w-full px-3.5 py-2.5 bg-[#0a0f34]/60 border border-border-glass rounded-xl text-xs text-white focus:outline-none focus:border-electric-blue/40"
                />
              </div>
              <div className="w-full sm:w-auto">
                <label className="block text-[9px] font-bold text-on-surface-variant uppercase tracking-wider mb-1.5 font-label-mono">Alert Frequency</label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#0a0f34]/60 border border-border-glass rounded-xl text-xs text-white focus:outline-none focus:border-electric-blue/40 font-semibold"
                >
                  <option value="instant">Instant Notification</option>
                  <option value="daily">Daily Summary</option>
                  <option value="weekly">Weekly Digest</option>
                </select>
              </div>
              <div className="flex gap-2 w-full sm:w-auto shrink-0 justify-end mt-2 sm:mt-0">
                <button
                  type="button"
                  onClick={() => setShowSaveDialog(false)}
                  className="px-4 py-2.5 border border-border-glass text-on-surface-variant hover:text-white rounded-xl text-xs font-semibold focus:outline-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingSearch || saveSuccess}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-electric-blue to-soft-violet hover:from-blue-600 hover:to-violet-600 text-white rounded-xl text-xs font-bold transition-all shadow-lg focus:outline-none"
                >
                  {isSavingSearch ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : saveSuccess ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Bell className="w-3.5 h-3.5" />
                  )}
                  {isSavingSearch ? "Saving..." : saveSuccess ? "Alert Configured!" : "Create Search Alert"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Quick Filter Tabs */}
      <div className="flex gap-2 pb-2 overflow-x-auto custom-scrollbar flex-wrap">
        {[
          { id: "all", label: "All Opportunities" },
          { id: "added_today", label: "Added Today" },
          { id: "ats", label: "Top ATS Openings" },
          { id: "startups", label: "Startup Roles" },
          { id: "iit_nit", label: "IITs / NITs Portal" },
          { id: "mncs", label: "Tech MNCs" },
          { id: "verified", label: "Verified Only" }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setQuickFilter(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all focus:outline-none ${
              quickFilter === tab.id
                ? "bg-gradient-to-r from-electric-blue to-soft-violet text-white shadow-md shadow-electric-blue/15"
                : "bg-[#0a0f34]/60 border border-border-glass text-on-surface-variant hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start relative">
        {/* Filter Sidebar container */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, x: -15, width: 0 }}
              animate={{ opacity: 1, x: 0, width: 230 }}
              exit={{ opacity: 0, x: -15, width: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="shrink-0 bg-surface-container/20 border border-border-glass rounded-2xl p-5 glass w-full lg:w-[230px] sticky top-20 overflow-hidden"
            >
              <FilterSidebar filters={filters} onChange={setFilters} onReset={resetFilters} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Results Catalog */}
        <div className="flex-1 min-w-0 w-full z-10">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {[...Array(6)].map((_, i) => (
                <InternshipCardSkeleton key={i} />
              ))}
            </div>
          ) : !internships?.length ? (
            <div className="flex flex-col items-center justify-center py-20 text-on-surface-variant bg-surface-container/20 border border-border-glass rounded-2xl glass text-center">
              <Briefcase className="w-12 h-12 mb-4 opacity-20 text-electric-blue animate-pulse" />
              <h3 className="text-white font-bold text-sm mb-1 font-headline-md">No Opportunities Found</h3>
              <p className="text-xs text-on-surface-variant max-w-xs mb-6 font-semibold leading-relaxed">
                We couldn&apos;t locate any listings matching your queries. Adjust filters to search broader scopes.
              </p>
              {(hasActiveFilters || query) && (
                <button
                  onClick={resetFilters}
                  className="bg-electric-blue/10 border border-electric-blue/20 text-electric-blue font-bold text-xs px-5 py-2.5 rounded-xl hover:bg-electric-blue/25 transition-all focus:outline-none font-label-mono uppercase tracking-wider"
                >
                  Clear Filters & Search Query
                </button>
              )}
            </div>
          ) : (
            <>
              <motion.div layout className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                <AnimatePresence mode="popLayout">
                  {filteredInternships.map((internship, i) => (
                    <motion.div
                      key={internship._id || internship.external_id}
                      layout
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25, delay: Math.min(0.015 * i, 0.2) }}
                    >
                      <InternshipCard 
                        internship={internship} 
                        onPreviewClick={() => setSelectedJob(internship)}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>

              {hasNextPage && (
                <div className="flex justify-center mt-8">
                  <button
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-electric-blue to-soft-violet hover:from-blue-600 hover:to-violet-600 text-white rounded-xl text-xs font-bold shadow-lg shadow-electric-blue/15 transition-all disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none"
                  >
                    {isFetchingNextPage ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Loading more roles…
                      </>
                    ) : (
                      <>
                        <Briefcase className="w-4 h-4" /> Load More Opportunities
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
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setSelectedJob(null)}
        />
      )}

      {/* Side Preview Panel Drawer */}
      <div 
        className={cn(
          "fixed top-0 right-0 h-full w-full md:w-[450px] bg-[#171c41]/95 backdrop-blur-3xl z-[60] border-l border-border-glass shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] flex flex-col",
          selectedJob ? "translate-x-0" : "translate-x-full"
        )}
      >
        {selectedJob && (
          <div className="flex flex-col h-full text-on-surface">
            <div className="p-6 border-b border-border-glass flex items-center justify-between">
              <h2 className="font-headline-md text-base font-bold text-white uppercase tracking-wider font-label-mono">Internship Details</h2>
              <button 
                onClick={() => setSelectedJob(null)}
                className="text-on-surface-variant hover:text-white transition-colors focus:outline-none p-1 rounded-lg hover:bg-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8 custom-scrollbar">
              <div className="flex items-center gap-5">
                <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center p-3 shadow-xl border border-white/10 shrink-0 overflow-hidden">
                  <img 
                    src={selectedJob.company_logo || `https://logo.clearbit.com/${selectedJob.company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`} 
                    alt="" 
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      const parent = (e.target as HTMLElement).parentElement;
                      if (parent) {
                        parent.innerHTML = `<span class="text-xl font-black text-electric-blue">${selectedJob.company[0]?.toUpperCase() || "I"}</span>`;
                        parent.className = "w-20 h-20 rounded-2xl bg-electric-blue/10 border border-electric-blue/20 flex items-center justify-center shrink-0 shadow-inner";
                      }
                    }}
                  />
                </div>
                <div className="min-w-0">
                  <h1 className="font-headline-lg text-lg text-white leading-tight font-bold">{selectedJob.title}</h1>
                  <p className="text-electric-blue font-label-mono text-xs uppercase tracking-wider font-bold mt-1.5">{selectedJob.company}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-surface-container/60 px-4 py-3 rounded-xl border border-border-glass text-center">
                  <p className="text-[10px] font-label-mono text-on-surface-variant/70 uppercase tracking-widest font-bold mb-1">Salary Range</p>
                  <p className="text-xs font-extrabold text-white">{selectedJob.stipend || selectedJob.salary || "Undisclosed"}</p>
                </div>
                <div className="bg-surface-container/60 px-4 py-3 rounded-xl border border-border-glass text-center">
                  <p className="text-[10px] font-label-mono text-on-surface-variant/70 uppercase tracking-widest font-bold mb-1">Duration</p>
                  <p className="text-xs font-extrabold text-white">{selectedJob.duration || "12 Weeks / Co-op"}</p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Terminal className="text-electric-blue w-4 h-4" />
                  <h3 className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-widest font-bold">About the Role</h3>
                </div>
                <p className="text-xs text-on-surface-variant leading-relaxed font-semibold">
                  Join the {selectedJob.category || "Core Engineering"} team to build next-generation tech solutions. You will work directly with Senior Engineers on high-load infrastructure, scalable services, and responsive design systems.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Zap className="text-soft-violet w-4 h-4" />
                  <h3 className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-widest font-bold">Requirements</h3>
                </div>
                <ul className="text-xs text-on-surface-variant leading-relaxed space-y-2.5 font-semibold">
                  <li className="flex items-start gap-2.5">
                    <span className="w-4.5 h-4.5 rounded-full bg-electric-blue/15 border border-electric-blue/20 flex items-center justify-center p-0.5 shrink-0 mt-0.5">
                      <Check className="w-2.5 h-2.5 text-electric-blue stroke-[3px]" />
                    </span>
                    <span>Currently pursuing BS/MS in Computer Science or related engineering field</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-4.5 h-4.5 rounded-full bg-electric-blue/15 border border-electric-blue/20 flex items-center justify-center p-0.5 shrink-0 mt-0.5">
                      <Check className="w-2.5 h-2.5 text-electric-blue stroke-[3px]" />
                    </span>
                    <span>Strong proficiency in languages like Go, Rust, Python, or TypeScript</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-4.5 h-4.5 rounded-full bg-electric-blue/15 border border-electric-blue/20 flex items-center justify-center p-0.5 shrink-0 mt-0.5">
                      <Check className="w-2.5 h-2.5 text-electric-blue stroke-[3px]" />
                    </span>
                    <span>Basic knowledge of cloud environments, databases, and microservices architecture</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="p-6 border-t border-border-glass bg-surface-container/30 flex gap-4">
              <a 
                href={selectedJob.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 bg-electric-blue hover:bg-blue-600 text-background rounded-xl font-label-mono text-xs font-bold text-center transition-all shadow-md shadow-electric-blue/20 hover:shadow-electric-blue/40 active:scale-[0.98] flex items-center justify-center gap-1.5"
              >
                <span>Apply Now</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
