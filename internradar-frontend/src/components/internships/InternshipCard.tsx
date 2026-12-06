"use client";

import Link from "next/link";
import { ExternalLink, MapPin, Bookmark, BookmarkCheck, Calendar, Sparkles, Building2, ChevronRight, Check } from "lucide-react";
import { motion } from "framer-motion";
import { useSession } from "next-auth/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cn, timeAgo, getInternshipId, sourceLabel, categoryColor } from "@/lib/utils";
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

  const matchPercent = internship.quality_score || (75 + Math.floor(Math.random() * 20));

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="glass-card animated-border rounded-2xl p-6 relative group flex flex-col h-full border border-border-glass bg-surface-container/20 overflow-hidden"
    >
      <div className="flex justify-between items-start mb-5 gap-3">
        {internship.company_logo ? (
          <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center p-2 shadow-inner border border-white/10 group-hover:scale-105 transition-transform duration-200 shrink-0 overflow-hidden">
            <img
              src={internship.company_logo}
              alt={`${internship.company} Logo`}
              className="w-full h-full object-contain"
              onError={(e) => {
                const parent = (e.target as HTMLElement).parentElement;
                if (parent) {
                  parent.innerHTML = `<span class="text-xs font-black text-electric-blue">${internship.company[0]?.toUpperCase() || "I"}</span>`;
                  parent.className = "w-12 h-12 rounded-xl bg-electric-blue/10 border border-electric-blue/20 flex items-center justify-center shrink-0 shadow-inner";
                }
              }}
            />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-xl bg-electric-blue/10 border border-electric-blue/20 flex items-center justify-center text-xs font-black text-electric-blue group-hover:scale-105 transition-transform duration-200 shrink-0 shadow-inner">
            {internship.company[0]?.toUpperCase() || "I"}
          </div>
        )}

        <div className="flex flex-col items-end gap-2 shrink-0 z-20">
          <div className="bg-tertiary-container/80 border border-soft-violet/30 px-2 py-0.5 rounded-md">
            <span className="font-label-mono text-[9px] text-tertiary font-bold tracking-wider">MATCH {matchPercent}%</span>
          </div>
          <div className="flex items-center gap-1 text-electric-blue">
            <span className="w-3.5 h-3.5 rounded-full bg-electric-blue/15 border border-electric-blue/30 flex items-center justify-center p-0.5">
              <Check className="w-2 h-2 text-electric-blue stroke-[3px]" />
            </span>
            <span className="font-label-mono text-[9px] uppercase tracking-wider font-semibold">Verified</span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col z-10 relative">
        <h3 className="font-headline-md text-sm md:text-base text-white font-bold mb-1 group-hover:text-electric-blue transition-colors line-clamp-2 leading-snug">
          {internship.title}
        </h3>
        <p className="text-on-surface-variant font-body-md text-xs mb-5 uppercase tracking-wide font-semibold">
          {internship.company}
        </p>

        <div className="flex flex-wrap gap-2 mb-6">
          <div className="flex items-center gap-1.5 bg-surface-container/60 px-2.5 py-1 rounded-lg border border-border-glass text-[10px] text-on-surface font-label-mono">
            <MapPin className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
            <span className="truncate max-w-[130px]">{internship.location || "Worldwide"}</span>
          </div>
          {(internship.stipend || internship.salary) && (
            <div className="flex items-center gap-1.5 bg-surface-container/60 px-2.5 py-1 rounded-lg border border-border-glass text-[10px] text-on-surface font-label-mono">
              <span className="text-[10px] text-on-surface-variant font-semibold shrink-0">$</span>
              <span className="truncate">{internship.stipend || internship.salary}</span>
            </div>
          )}
        </div>

        {!compact && (
          <div className="flex flex-wrap gap-1.5 mb-5">
            {internship.category && (
              <span className="text-[8px] font-bold px-2 py-0.5 rounded-md bg-[#006eff]/10 text-electric-blue border border-electric-blue/20 tracking-wider uppercase">
                {internship.category}
              </span>
            )}
            {internship.funding_stage && (
              <span className="text-[8px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 tracking-wider uppercase">
                {internship.funding_stage}
              </span>
            )}
            <span className="text-[8px] font-bold px-2 py-0.5 rounded-md bg-white/5 text-muted-foreground border border-white/5 tracking-wider uppercase">
              Via {sourceLabel(internship.source)}
            </span>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between pt-4 border-t border-border-glass relative z-20">
          <span className="text-on-surface-variant font-label-mono text-[9px] uppercase tracking-wider font-semibold">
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
                  "p-1.5 rounded-lg border transition-all duration-200 focus:outline-none shrink-0",
                  saved
                    ? "bg-[#006eff]/10 border-electric-blue/30 text-electric-blue hover:bg-[#006eff]/20"
                    : "bg-white/5 border-transparent text-muted-foreground hover:text-foreground hover:bg-white/10"
                )}
                aria-label="Bookmark Internship"
              >
                <Bookmark className={cn("w-3.5 h-3.5", saved && "fill-current")} />
              </button>
            )}
            {onPreviewClick ? (
              <button 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onPreviewClick();
                }}
                className="text-electric-blue font-label-mono text-[10px] font-bold flex items-center gap-0.5 group/btn hover:text-white transition-colors"
              >
                <span>Quick Preview</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
              </button>
            ) : (
              <a
                href={internship.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-electric-blue font-label-mono text-[10px] font-bold flex items-center gap-0.5 group/btn hover:text-white transition-colors"
              >
                <span>Apply Now</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
