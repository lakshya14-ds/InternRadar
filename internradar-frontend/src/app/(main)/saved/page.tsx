"use client";

import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState, useMemo } from "react";
import { usersApi } from "@/lib/api";
import { InternshipCard } from "@/components/internships/InternshipCard";

export default function SavedPage() {
  const { data: session } = useSession();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"newest" | "company" | "title">("newest");

  const { data: saved, isLoading } = useQuery({
    queryKey: ["bookmarks", session?.accessToken],
    queryFn: () => usersApi.bookmarks(session!.accessToken!),
    enabled: !!session?.accessToken,
  });

  // Calculate live bookmark metrics
  const stats = useMemo(() => {
    if (!saved) return { total: 0, remote: 0, categories: {} as Record<string, number> };
    const remoteCount = saved.filter(item => item.remote).length;
    const catMap: Record<string, number> = {};
    saved.forEach(item => {
      const cat = item.category || "Other";
      catMap[cat] = (catMap[cat] || 0) + 1;
    });
    return {
      total: saved.length,
      remote: remoteCount,
      categories: catMap
    };
  }, [saved]);

  // Search, filter, and sort list
  const filteredAndSorted = useMemo(() => {
    if (!saved) return [];
    let items = [...saved];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        item => item.title.toLowerCase().includes(q) || item.company.toLowerCase().includes(q)
      );
    }

    // Category filter
    if (selectedCategory !== "All") {
      items = items.filter(item => (item.category || "Other") === selectedCategory);
    }

    // Sorting logic
    if (sortBy === "company") {
      items.sort((a, b) => a.company.localeCompare(b.company));
    } else if (sortBy === "title") {
      items.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      // Default to "newest" / recently saved (using array order as proxy, or posted date)
      items.reverse();
    }

    return items;
  }, [saved, searchQuery, selectedCategory, sortBy]);

  const categoriesList = useMemo(() => {
    if (!stats.categories) return [];
    return ["All", ...Object.keys(stats.categories)];
  }, [stats.categories]);

  if (!session) {
    return (
      <div className="mx-auto mt-10 flex max-w-xl flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-24 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-raised text-action">
          <Bookmark className="h-6 w-6" />
        </div>
        <h2 className="mb-1 text-sm font-semibold text-ink">Saved internships need an account</h2>
        <p className="mb-6 max-w-xs text-center text-xs font-medium leading-relaxed text-mist">
          Sign in to save internship opportunities and keep them across devices.
        </p>
        <Link
          href="/login"
          className="rounded-xl bg-action px-6 py-3 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Title */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="mb-0.5 text-2xl font-semibold tracking-tight text-ink md:text-3xl">Saved internships</h1>
          <p className="text-xs font-medium text-mist">
            Track the applications you have bookmarked
          </p>
        </div>
      </div>

      {/* Quick stats board */}
      {saved && saved.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-faint">Saved</p>
            <p className="mt-1 text-3xl font-medium tabular-nums text-ink">{stats.total}</p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-faint">Remote</p>
            <p className="mt-1 text-3xl font-medium tabular-nums text-ink">{stats.remote}</p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="text-xs font-medium text-faint">Top category</p>
            <p className="mt-1 max-w-[170px] truncate text-xl font-semibold text-ink">
              {Object.entries(stats.categories).sort((a, b) => b[1] - a[1])[0]?.[0] || "None"}
            </p>
          </div>
        </div>
      )}

      {/* Filter and search toolbar */}
      {saved && saved.length > 0 && (
        <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 lg:flex-row lg:items-center">
          {/* Left: category chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {categoriesList.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={selectedCategory === cat}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? "border-transparent bg-action text-action-ink"
                    : "border-line bg-raised text-mist hover:text-ink"
                }`}
              >
                {cat} {cat !== "All" && `(${stats.categories[cat] || 0})`}
              </button>
            ))}
          </div>

          {/* Right: Search and Sort toolbar */}
          <div className="flex flex-col items-center gap-3 sm:flex-row">
            {/* Search inputs */}
            <div className="relative w-full sm:w-60">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
              <input
                type="text"
                placeholder="Search saved items..."
                aria-label="Search saved items"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-line bg-raised py-2 pl-9 pr-4 text-xs text-ink placeholder:text-faint"
              />
            </div>

            {/* Sort selectors */}
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <div className="rounded-xl border border-line bg-raised p-2 text-faint">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "newest" | "company" | "title")}
                aria-label="Sort saved items"
                className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-xs font-medium text-mist sm:w-auto"
              >
                <option value="newest">Recently saved</option>
                <option value="company">Company name</option>
                <option value="title">Internship title</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Main content lists */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-[260px] rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      ) : !saved?.length ? (
        <div className="mx-auto flex max-w-xl flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-20 text-center">
          <Bookmark className="mb-4 h-12 w-12 text-faint opacity-40" />
          <h3 className="mb-1 text-sm font-semibold text-ink">No saved listings</h3>
          <p className="mb-6 max-w-xs text-xs font-medium leading-relaxed text-mist">
            Find internship positions on the browse feed and bookmark them here.
          </p>
          <Link
            href="/internships"
            className="inline-flex items-center gap-1.5 rounded-xl bg-action px-5 py-2.5 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]"
          >
            Explore listings
          </Link>
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center text-xs font-medium leading-relaxed text-mist">
          <p className="mb-2">No saved opportunities match your current filters.</p>
          <button
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("All");
            }}
            className="text-xs font-semibold text-action hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredAndSorted.map((internship) => (
            <InternshipCard key={internship._id || internship.external_id} internship={internship} />
          ))}
        </div>
      )}
    </div>
  );
}
