"use client";

import { ExternalLink, MapPin, Bookmark, ChevronRight } from "lucide-react";
import { useSession } from "next-auth/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn, timeAgo, getInternshipId, sourceLabel } from "@/lib/utils";
import { usersApi } from "@/lib/api";
import { useAppStore } from "@/store/useStore";
import type { Internship } from "@/types";

interface Props {
  internship: Internship;
  compact?: boolean;
  onPreviewClick?: () => void;
}

export function InternshipCard({ internship, compact, onPreviewClick }: Props) {
  const { data: session } = useSession();
  const { isBookmarked, toggleBookmark } = useAppStore();
  const queryClient = useQueryClient();
  const id = getInternshipId(internship);
  const saved = isBookmarked(id);

  const bookmarkMutation = useMutation({
    mutationFn: async () => {
      if (!session?.accessToken) return;
      if (saved) {
        await usersApi.removeBookmark(session.accessToken, id);
      } else {
        await usersApi.addBookmark(session.accessToken, id);
      }
      toggleBookmark(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
    },
  });

  const matchPercent = typeof internship.quality_score === "number" ? internship.quality_score : null;

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface p-6"
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        {internship.company_logo ? (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-2">
            <img
              src={internship.company_logo}
              alt={`${internship.company} Logo`}
              className="h-full w-full object-contain"
              onError={(e) => {
                const parent = (e.target as HTMLElement).parentElement;
                if (parent) {
                  parent.innerHTML = `<span class="text-xs font-bold text-action">${internship.company[0]?.toUpperCase() || "I"}</span>`;
                  parent.className = "w-12 h-12 rounded-xl bg-action/10 border border-line flex items-center justify-center shrink-0";
                }
              }}
            />
          </div>
        ) : (
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-action/10 text-xs font-bold text-action">
            {internship.company[0]?.toUpperCase() || "I"}
          </div>
        )}

        {matchPercent !== null ? (
          <div className="shrink-0 rounded-md border border-line bg-raised px-2 py-0.5">
            <span className="font-mono text-[11px] font-semibold text-mist">Match {matchPercent}%</span>
          </div>
        ) : null}
      </div>

      <div className="relative flex flex-1 flex-col">
        <h3 className="mb-1 line-clamp-2 text-sm font-semibold leading-snug text-ink md:text-base">
          {internship.title}
        </h3>
        <p className="mb-5 text-xs font-medium text-mist">
          {internship.company}
        </p>

        <div className="mb-6 flex flex-wrap gap-2">
          <div className="flex items-center gap-1.5 rounded-lg border border-line bg-raised px-2.5 py-1 font-mono text-[11px] text-ink">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-faint" />
            <span className="max-w-[130px] truncate">{internship.location || "Worldwide"}</span>
          </div>
          {(internship.stipend || internship.salary) && (
            <div className="flex items-center gap-1.5 rounded-lg border border-line bg-raised px-2.5 py-1 font-mono text-[11px] text-ink">
              <span className="shrink-0 text-[11px] font-semibold text-faint">$</span>
              <span className="truncate">{internship.stipend || internship.salary}</span>
            </div>
          )}
        </div>

        {!compact && (
          <div className="mb-5 flex flex-wrap gap-1.5">
            {internship.category && (
              <span className="rounded-md border border-line bg-raised px-2 py-0.5 text-[11px] font-semibold text-mist">
                {internship.category}
              </span>
            )}
            {internship.funding_stage && (
              <span className="rounded-md border border-line bg-raised px-2 py-0.5 text-[11px] font-semibold text-mist">
                {internship.funding_stage}
              </span>
            )}
            <span className="rounded-md border border-line bg-raised px-2 py-0.5 text-[11px] font-semibold text-mist">
              Via {sourceLabel(internship.source)}
            </span>
          </div>
        )}

        <div className="relative mt-auto flex items-center justify-between border-t border-line pt-4">
          <span className="font-mono text-[11px] text-faint">
            {timeAgo(internship.posted_at || internship.scraped_at)}
          </span>
          <div className="flex items-center gap-2">
            {session && (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  bookmarkMutation.mutate();
                }}
                className={cn(
                  "shrink-0 rounded-lg border p-1.5 transition-colors",
                  saved
                    ? "border-action/40 bg-action/10 text-action"
                    : "border-transparent text-faint hover:bg-white/5 hover:text-ink"
                )}
                aria-label="Bookmark Internship"
                aria-pressed={saved}
              >
                <Bookmark className={cn("h-3.5 w-3.5", saved && "fill-current")} />
              </button>
            )}
            {onPreviewClick ? (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onPreviewClick();
                }}
                className="group/btn flex items-center gap-0.5 text-xs font-semibold text-action transition-colors hover:text-ink"
              >
                <span>Quick Preview</span>
                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover/btn:translate-x-0.5" />
              </button>
            ) : (
              <a
                href={internship.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs font-semibold text-action transition-colors hover:text-ink"
              >
                <span>Apply Now</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
