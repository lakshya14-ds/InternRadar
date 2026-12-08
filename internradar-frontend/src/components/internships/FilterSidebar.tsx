"use client";

import { X, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { CATEGORIES, SOURCES } from "@/types";

export interface Filters {
  category: string;
  source: string;
  remote: boolean | null;
  period: "all" | "24h" | "7d";
}

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  onReset: () => void;
}

const PERIODS = [
  { value: "all", label: "All time" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
];

export function FilterSidebar({ filters, onChange, onReset }: Props) {
  const set = (partial: Partial<Filters>) => onChange({ ...filters, ...partial });
  const hasActive = filters.category || filters.source || filters.remote !== null || filters.period !== "all";

  return (
    <aside className="w-full space-y-6">
      <div className="flex items-center justify-between border-b border-line pb-3">
        <span className="text-sm font-semibold text-ink">Filters</span>
        {hasActive && (
          <button onClick={onReset} className="flex items-center gap-1 text-xs font-semibold text-action transition-colors hover:text-ink">
            <X className="h-3.5 w-3.5" /> Reset
          </button>
        )}
      </div>

      {/* Remote Toggle */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-faint">Work arrangement</p>
        <button
          onClick={() => set({ remote: filters.remote === true ? null : true })}
          aria-pressed={filters.remote === true}
          className={cn(
            "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors",
            filters.remote === true
              ? "border-line bg-action/15 text-action"
              : "border-transparent text-mist hover:bg-white/5 hover:text-ink"
          )}
        >
          <span>Remote only</span>
          {filters.remote === true && <Check className="h-3.5 w-3.5 text-action" />}
        </button>
      </div>

      {/* Date Posted */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-faint">Date added</p>
        <div className="space-y-1">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => set({ period: p.value as Filters["period"] })}
              aria-pressed={filters.period === p.value}
              className={cn(
                "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors",
                filters.period === p.value
                  ? "border-line bg-action/15 text-action"
                  : "border-transparent text-mist hover:bg-white/5 hover:text-ink"
              )}
            >
              <span>{p.label}</span>
              {filters.period === p.value && <Check className="h-3.5 w-3.5 text-action" />}
            </button>
          ))}
        </div>
      </div>

      {/* Categories */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-faint">Category</p>
        <div className="custom-scrollbar max-h-56 space-y-0.5 overflow-y-auto pr-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => set({ category: filters.category === cat ? "" : cat })}
              aria-pressed={filters.category === cat}
              className={cn(
                "flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                filters.category === cat
                  ? "border-line bg-action/15 text-action"
                  : "border-transparent text-mist hover:bg-white/5 hover:text-ink"
              )}
            >
              <span className="truncate">{cat}</span>
              {filters.category === cat && <Check className="ml-1 h-3.5 w-3.5 shrink-0 text-action" />}
            </button>
          ))}
        </div>
      </div>

      {/* Sources */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-faint">Source</p>
        <div className="custom-scrollbar max-h-48 space-y-0.5 overflow-y-auto pr-1">
          {SOURCES.map((src) => (
            <button
              key={src}
              onClick={() => set({ source: filters.source === src ? "" : src })}
              aria-pressed={filters.source === src}
              className={cn(
                "flex w-full items-center justify-between rounded-lg border px-3 py-1.5 text-left text-xs capitalize transition-colors",
                filters.source === src
                  ? "border-line bg-action/15 text-action"
                  : "border-transparent text-mist hover:bg-white/5 hover:text-ink"
              )}
            >
              <span className="truncate">{src}</span>
              {filters.source === src && <Check className="h-3.5 w-3.5 shrink-0 text-action" />}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
