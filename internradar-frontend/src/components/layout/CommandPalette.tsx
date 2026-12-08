"use client";

import * as React from "react";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Briefcase, Bookmark, LayoutDashboard, User, ArrowRight, CornerDownLeft, Sparkles } from "lucide-react";
import { internshipsApi } from "@/lib/api";
import type { Internship } from "@/types";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Internship[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();
  const listRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcut listener for Ctrl + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Reactive search query fetching
  useEffect(() => {
    if (!query) {
      setResults([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await internshipsApi.search({ title: query, limit: 5 });
        setResults(data.results || []);
        setSelectedIndex(0);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(delayDebounce);
  }, [query]);

  const handleNavigate = (path: string) => {
    router.push(path);
    setOpen(false);
    setQuery("");
  };

  const handleSelectResult = (item: Internship) => {
    handleNavigate(`/dashboard/internships/${item._id || item.id}`);
  };

  // Keyboard navigation within suggestions/results
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const totalItems = query ? results.length : quickActions.length + trendingCategories.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (query && results[selectedIndex]) {
        handleSelectResult(results[selectedIndex]);
      } else if (!query) {
        const combined = [...quickActions, ...trendingCategories];
        const selected = combined[selectedIndex];
        if (selected) {
          handleNavigate(selected.href);
        }
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  // Auto scroll into view for keyboard selection
  useEffect(() => {
    if (listRef.current) {
      const activeElement = listRef.current.querySelector("[data-active='true']");
      if (activeElement) {
        activeElement.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  const quickActions = [
    { label: "Go to Dashboard", href: "/dashboard", icon: LayoutDashboard, desc: "System Status & Insights" },
    { label: "Browse Internships", href: "/internships", icon: Briefcase, desc: "Search and filter roles" },
    { label: "Saved Bookmarks", href: "/saved", icon: Bookmark, desc: "Access your collections" },
    { label: "Profile Preferences", href: "/profile", icon: User, desc: "Notification settings" },
  ];

  const trendingCategories = [
    { label: "Software Engineering", href: "/dashboard/internships?category=Software+Engineering", icon: Sparkles, desc: "Filter by Tech Roles" },
    { label: "AI & Deep Tech", href: "/dashboard/internships?category=AI", icon: Sparkles, desc: "Filter by Artificial Intelligence" },
    { label: "Data Science", href: "/dashboard/internships?category=Data+Science", icon: Sparkles, desc: "Filter by Analytics Roles" },
    { label: "UI/UX Design", href: "/dashboard/internships?category=UI%2FUX", icon: Sparkles, desc: "Filter by Creative Design" },
  ];

  return (
    <>
      {/* Visual indicator in layout */}
      <button
        onClick={() => setOpen(true)}
        className="hidden select-none items-center gap-2 rounded-xl border border-line bg-raised px-3 py-1.5 text-xs text-mist transition-colors hover:border-line-strong md:flex"
      >
        <Search className="h-3.5 w-3.5 text-faint" />
        <span>Search internship database...</span>
        <kbd className="pointer-events-none ml-4 inline-flex h-4 select-none items-center gap-0.5 rounded border border-line bg-white/5 px-1.5 font-mono text-[9px] font-medium text-faint">
          <span className="text-[10px]">⌘</span>K
        </kbd>
      </button>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <AnimatePresence>
            {open && (
              <>
                <Dialog.Overlay asChild>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 bg-black/70"
                  />
                </Dialog.Overlay>

                <Dialog.Content asChild>
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    onKeyDown={handleKeyDown}
                    className="fixed left-[50%] top-[15%] z-50 max-h-[70vh] w-full max-w-lg translate-x-[-50%] overflow-hidden rounded-2xl border border-line bg-raised shadow-2xl focus:outline-none"
                  >
                    <Dialog.Title className="sr-only">Search Dialog</Dialog.Title>
                    <Dialog.Description className="sr-only">
                      Search internships, companies, and roles
                    </Dialog.Description>
                    <div className="flex items-center border-b border-line px-4 py-3">
                      <Search className="mr-3 h-4 w-4 text-faint" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search roles, tech stack, or hiring firms..."
                        className="flex-1 border-0 bg-transparent text-sm text-ink placeholder:text-faint focus:outline-none"
                        autoFocus
                      />
                      <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border border-line bg-white/5 px-1.5 font-mono text-[9px] font-medium text-faint">
                        ESC
                      </kbd>
                    </div>

                    <div ref={listRef} className="hide-scrollbar max-h-[360px] overflow-y-auto p-2">
                      {loading && (
                        <div className="flex items-center justify-center gap-2 py-10 text-xs text-mist">
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ repeat: Infinity, ease: "linear", duration: 1 }}
                            className="h-4 w-4 rounded-full border-2 border-action border-t-transparent"
                          />
                          <span>Searching listings...</span>
                        </div>
                      )}

                      {!loading && query && results.length === 0 && (
                        <div className="py-10 text-center text-xs text-mist">
                          No matching internships found for &quot;{query}&quot;
                        </div>
                      )}

                      {!loading && query && results.length > 0 && (
                        <div className="space-y-1">
                          <p className="px-2 py-1.5 text-xs font-semibold text-faint">
                            Opportunities
                          </p>
                          {results.map((item, idx) => {
                            const active = selectedIndex === idx;
                            return (
                              <button
                                key={item._id || item.id}
                                onClick={() => handleSelectResult(item)}
                                data-active={active}
                                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                                  active
                                    ? "border-line bg-action/15 text-ink"
                                    : "border-transparent text-mist hover:bg-white/5 hover:text-ink"
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-action/15 text-xs font-bold text-action">
                                    {item.company.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-ink">
                                      {item.title}
                                    </p>
                                    <p className="mt-0.5 truncate text-[11px] text-faint">
                                      {item.company} &bull; {item.location}
                                    </p>
                                  </div>
                                </div>
                                {active && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-action opacity-80" />}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {!query && (
                        <div className="space-y-4">
                          <div>
                            <p className="px-2 py-1.5 text-xs font-semibold text-faint">
                              Quick navigation
                            </p>
                            <div className="space-y-0.5">
                              {quickActions.map((action, idx) => {
                                const active = selectedIndex === idx;
                                return (
                                  <button
                                    key={action.href}
                                    onClick={() => handleNavigate(action.href)}
                                    data-active={active}
                                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors ${
                                      active
                                        ? "border-line bg-action/15 text-ink"
                                        : "border-transparent text-mist hover:bg-white/5 hover:text-ink"
                                    }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <action.icon className="h-4 w-4 shrink-0 text-faint" />
                                      <div>
                                        <p className="text-xs font-semibold text-ink">{action.label}</p>
                                        <p className="mt-0.5 text-[11px] text-faint">{action.desc}</p>
                                      </div>
                                    </div>
                                    {active && <ArrowRight className="h-3.5 w-3.5 text-action" />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div>
                            <p className="px-2 py-1.5 text-xs font-semibold text-faint">
                              Trending filters
                            </p>
                            <div className="space-y-0.5">
                              {trendingCategories.map((cat, idx) => {
                                const relativeIdx = idx + quickActions.length;
                                const active = selectedIndex === relativeIdx;
                                return (
                                  <button
                                    key={cat.href}
                                    onClick={() => handleNavigate(cat.href)}
                                    data-active={active}
                                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                                      active
                                        ? "border-line bg-action/15 text-ink"
                                        : "border-transparent text-mist hover:bg-white/5 hover:text-ink"
                                    }`}
                                  >
                                    <div className="flex items-center gap-3">
                                      <cat.icon className="h-4 w-4 shrink-0 text-faint" />
                                      <div>
                                        <p className="text-xs font-semibold text-ink">{cat.label}</p>
                                        <p className="mt-0.5 text-[11px] text-faint">{cat.desc}</p>
                                      </div>
                                    </div>
                                    {active && <ArrowRight className="h-3.5 w-3.5 text-action" />}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                </Dialog.Content>
              </>
            )}
          </AnimatePresence>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
