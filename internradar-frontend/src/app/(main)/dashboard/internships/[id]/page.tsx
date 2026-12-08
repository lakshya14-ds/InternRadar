"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, MapPin, ExternalLink, Bookmark, BookmarkCheck, Calendar, Building2, Globe, CheckCircle2, ChevronRight, Share2, DollarSign, Hourglass, Award, ShieldAlert, ClipboardCheck } from "lucide-react";
import { useSession } from "next-auth/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { internshipsApi, usersApi, companiesApi } from "@/lib/api";
import { cn, timeAgo, sourceLabel, getInternshipId } from "@/lib/utils";
import { useAppStore } from "@/store/useStore";
import { InternshipCard } from "@/components/internships/InternshipCard";
import Link from "next/link";

export default function InternshipDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: session } = useSession();
  const { isBookmarked, toggleBookmark } = useAppStore();
  const queryClient = useQueryClient();
  const [copiedLink, setCopiedLink] = useState(false);

  const { data: internship, isLoading } = useQuery({
    queryKey: ["internship", id],
    queryFn: () => internshipsApi.getById(id),
    enabled: !!id,
  });

  const { data: enrichedCompany } = useQuery({
    queryKey: ["company-enrich", internship?.company],
    queryFn: () => companiesApi.enrich(internship!.company),
    enabled: !!internship?.company,
  });

  const { data: related } = useQuery({
    queryKey: ["internships", "recommendations", id],
    queryFn: () => internshipsApi.getRecommendations(id),
    enabled: !!id,
  });

  const saved = isBookmarked(id);
  const bookmarkMutation = useMutation({
    mutationFn: async () => {
      if (!session?.accessToken) { router.push("/login"); return; }
      if (saved) await usersApi.removeBookmark(session.accessToken, id);
      else await usersApi.addBookmark(session.accessToken, id);
      toggleBookmark(id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["bookmarks"] }),
  });

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: internship?.title,
        text: `Check out this internship at ${internship?.company}`,
        url: window.location.href,
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="h-6 w-32 rounded-xl bg-raised" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="h-44 rounded-2xl border border-line bg-surface" />
            <div className="h-96 rounded-2xl border border-line bg-surface" />
          </div>
          <div className="h-96 rounded-2xl border border-line bg-surface" />
        </div>
      </div>
    );
  }

  if (!internship) {
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-line bg-surface px-6 py-20 text-center">
        <p className="mb-4 text-xs font-semibold text-mist">Internship opportunity not found or might have expired.</p>
        <button onClick={() => router.back()} className="inline-flex items-center gap-1.5 rounded-xl bg-action px-5 py-2.5 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to opportunities feed
        </button>
      </div>
    );
  }

  const relatedFiltered = related
    ? related.filter((r) => getInternshipId(r) !== id).slice(0, 3)
    : [];

  return (
    <div className="relative mx-auto max-w-7xl space-y-6">
      {/* Top back navigation and quick action row */}
      <div className="flex items-center justify-between border-b border-line pb-2">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-xs font-semibold text-mist transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to listings
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="flex items-center gap-1.5 rounded-xl border border-line bg-raised px-3 py-2 text-mist transition-colors hover:text-ink"
            title="Share opportunity"
          >
            {copiedLink ? <ClipboardCheck className="h-3.5 w-3.5 text-ok" /> : <Share2 className="h-3.5 w-3.5" />}
            <span className="text-xs font-semibold">{copiedLink ? "Copied" : "Share link"}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-3">
        {/* LEFT COLUMN: Main internship content details */}
        <div className="space-y-6 lg:col-span-2">
          {/* Header Card */}
          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 md:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div className="flex items-start gap-4">
                {enrichedCompany?.logo ? (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-white p-2">
                    <img
                      src={enrichedCompany.logo}
                      alt={`${internship.company} Logo`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-line bg-action/10 text-2xl font-bold text-action">
                    {internship.company[0]?.toUpperCase()}
                  </div>
                )}
                <div className="space-y-1">
                  <h1 className="text-xl font-semibold leading-snug tracking-tight text-ink md:text-2xl">
                    {internship.title}
                  </h1>
                  <p className="flex items-center gap-2 text-xs font-semibold text-action">
                    <span>{internship.company}</span>
                    <span className="h-1 w-1 rounded-full bg-faint" />
                    <span className="text-mist">{internship.location}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
              {internship.category && (
                <span className="rounded-full border border-line bg-raised px-3 py-1 text-[11px] font-semibold text-mist">
                  {internship.category}
                </span>
              )}
              <span className="rounded-full border border-line bg-raised px-3 py-1 text-[11px] font-semibold text-mist">
                {sourceLabel(internship.source)} board link
              </span>
              <span className="rounded-full border border-line bg-raised px-3 py-1 text-[11px] font-semibold text-mist">
                {internship.employment_type || "Internship"}
              </span>
            </div>
          </div>

          {/* Job Description Card */}
          {internship.description ? (
            <div className="space-y-6 rounded-2xl border border-line bg-surface p-6 md:p-8">
              <h2 className="border-b border-line pb-3 text-xs font-semibold text-ink">
                Role overview and description
              </h2>
              <div className="whitespace-pre-wrap font-sans text-xs font-medium leading-relaxed text-mist md:text-sm">
                {internship.description}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center text-xs font-medium text-mist">
              Description details are not fully parsed. Click &quot;Apply now&quot; to see original job post description on {internship.company}&apos;s career site.
            </div>
          )}

          {/* Company Enrichment Card */}
          {enrichedCompany && (
            <div className="space-y-6 rounded-2xl border border-line bg-surface p-6 md:p-8">
              <div className="flex items-center gap-4 border-b border-line pb-4">
                {enrichedCompany.logo && (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-1.5">
                    <img
                      src={enrichedCompany.logo}
                      alt={`${internship.company} Logo`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
                <div>
                  <h3 className="text-xs font-semibold text-ink">{internship.company}</h3>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] font-medium text-faint">
                    {enrichedCompany.industry && <span>{enrichedCompany.industry}</span>}
                    {enrichedCompany.company_size && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{enrichedCompany.company_size} employees</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {enrichedCompany.description && (
                <p className="font-sans text-xs font-medium leading-relaxed text-mist">
                  {enrichedCompany.description}
                </p>
              )}

              {enrichedCompany.website && (
                <a
                  href={enrichedCompany.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-action transition-colors hover:underline"
                >
                  Visit corporate webpage <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Sticky summary card */}
        <div className="lg:col-span-1">
          <div className="sticky top-20 space-y-6">
            <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6">
              <h3 className="mb-4 border-b border-line pb-3 text-xs font-semibold text-faint">Details</h3>

              <div className="mb-6 space-y-4">
                {[
                  { icon: MapPin, label: "Workplace", value: internship.work_type || (internship.remote ? "Remote" : "On-site") },
                  { icon: Globe, label: "Location", value: internship.location || "Not specified" },
                  { icon: DollarSign, label: "Compensation", value: internship.stipend || internship.salary || "Not specified" },
                  { icon: Hourglass, label: "Duration", value: internship.duration || "Not specified" },
                  { icon: Award, label: "Experience", value: internship.experience_level || "Not specified" },
                  { icon: ShieldAlert, label: "Deadline", value: internship.application_deadline || "Not specified" },
                  { icon: Calendar, label: "Posted", value: timeAgo(internship.posted_at || internship.scraped_at) },
                  { icon: Building2, label: "Source", value: sourceLabel(internship.source) },
                ].map((item, idx) => (
                  <div key={idx} className="flex gap-3">
                    <div className="h-fit shrink-0 rounded-lg border border-line bg-raised p-1.5 text-faint">
                      <item.icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-faint">{item.label}</p>
                      <p className="mt-0.5 text-xs font-semibold text-ink">{item.value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {internship.benefits && internship.benefits.length > 0 && (
                <div className="mb-6 border-t border-line pt-4">
                  <p className="mb-3 text-[11px] font-medium text-faint">Benefits and perks</p>
                  <div className="flex flex-wrap gap-1.5">
                    {internship.benefits.map((benefit) => (
                      <span key={benefit} className="rounded border border-ok/30 bg-ok/10 px-2 py-0.5 text-[11px] font-semibold text-ok">
                        {benefit}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {internship.skills && internship.skills.length > 0 && (
                <div className="mb-6 border-t border-line pt-4">
                  <p className="mb-3 text-[11px] font-medium text-faint">Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {internship.skills.map((skill) => (
                      <span key={skill} className="rounded border border-line bg-raised px-2 py-0.5 text-[11px] font-semibold text-mist">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Action CTAs */}
              <div className="space-y-3 pt-2">
                {/* Apply redirect untouched */}
                <a
                  href={internship.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-action py-3 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]"
                >
                  Apply on employer page <ExternalLink className="h-4 w-4" />
                </a>

                {session && (
                  <button
                    onClick={() => bookmarkMutation.mutate()}
                    aria-pressed={saved}
                    className={cn(
                      "flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition-colors",
                      saved
                        ? "border-action/40 bg-action/10 text-action"
                        : "border-line bg-raised text-mist hover:border-line-strong hover:text-ink"
                    )}
                  >
                    {saved ? (
                      <>
                        <BookmarkCheck className="h-4 w-4 text-action" /> Saved
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-4 w-4" /> Save opportunity
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="flex gap-2 rounded-2xl border border-line bg-surface p-4 text-[11px] font-medium text-mist">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" />
              <span>Apply links open the employer&apos;s original posting.</span>
            </div>
          </div>
        </div>
      </div>

      {/* RELATED OPPORTUNITIES */}
      {relatedFiltered.length > 0 && (
        <div className="border-t border-line pt-8">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-ink">Related opportunities</h2>
              <p className="mt-0.5 text-[11px] text-faint">More roles from the same feed</p>
            </div>
            {internship.category && (
              <Link href={`/dashboard/internships?category=${encodeURIComponent(internship.category)}`} className="flex items-center gap-0.5 text-xs font-semibold text-action hover:underline">
                Browse category <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {relatedFiltered.map((r) => (
              <InternshipCard key={getInternshipId(r)} internship={r} compact />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
