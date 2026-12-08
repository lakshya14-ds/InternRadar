"use client";

import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Building2, Globe, Users, Briefcase, MapPin, Tag, ArrowLeft,
  Loader2, Sparkles, TrendingUp
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from "recharts";
import { companiesApi } from "@/lib/api";
import { InternshipCard } from "@/components/internships/InternshipCard";

export default function CompanyProfilePage() {
  const params = useParams();
  const router = useRouter();
  const companyName = decodeURIComponent(params.name as string);

  // Fetch company details
  const { data: details, isLoading, error } = useQuery({
    queryKey: ["company-details", companyName],
    queryFn: () => companiesApi.getCompanyDetails(companyName),
    enabled: !!companyName,
  });

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-32 text-mist">
        <Loader2 className="mb-4 h-8 w-8 animate-spin text-action" />
        <p role="status" className="text-xs font-medium">Loading company profile…</p>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-line bg-surface px-6 py-20 text-center">
        <Building2 className="mx-auto mb-4 h-12 w-12 text-faint opacity-40" />
        <h3 className="mb-2 text-sm font-semibold text-ink">Company profile not found</h3>
        <p className="mb-6 text-xs text-mist">We couldn&apos;t retrieve details for this organization.</p>
        <button onClick={() => router.back()} className="inline-flex items-center gap-1 rounded-xl bg-action px-4 py-2 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]">
          <ArrowLeft className="h-3.5 w-3.5" /> Go back
        </button>
      </div>
    );
  }

  const { brand, open_internships, hiring_activity, skills_in_demand, locations } = details;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Back Button */}
      <button
        onClick={() => router.back()}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-mist transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> Back to listings
      </button>

      {/* Hero Header Card */}
      <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 md:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-start gap-5 md:items-center">
            {/* Logo */}
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-white p-2">
              <img
                src={brand.logo}
                alt={`${companyName} Logo`}
                className="h-full w-full object-contain"
                onError={(e) => {
                  const parent = (e.target as HTMLElement).parentElement;
                  if (parent) {
                    parent.innerHTML = `<span class="text-2xl font-bold text-action">${companyName[0].toUpperCase()}</span>`;
                    parent.className = "w-16 h-16 rounded-2xl bg-action/10 flex items-center justify-center border border-line";
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-3xl font-semibold tracking-tight text-ink">{companyName}</h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-mist">
                <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5 text-faint" /> {brand.industry || "Industry not specified"}</span>
                <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5 text-faint" /> {brand.company_size || "Size not specified"}</span>
                {brand.website && (
                  <a
                    href={brand.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-action hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0" /> Website
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 gap-3">
            <div className="min-w-[100px] rounded-2xl border border-line bg-raised px-5 py-3 text-center">
              <div className="text-2xl font-medium tabular-nums text-ink">{open_internships.length}</div>
              <div className="text-[11px] font-medium text-faint">Active roles</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">

        {/* Main Content (Overview, Timeline, Open Roles) */}
        <div className="space-y-6 lg:col-span-2">

          {/* Overview */}
          <div className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
              <Sparkles className="h-4 w-4 text-faint" />
              <span>Company overview</span>
            </h2>
            <p className="text-xs font-medium leading-relaxed text-mist">
              {brand.description || "No company overview available."}
            </p>
          </div>

          {/* Hiring Activity Timeline Chart */}
          <div className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="mb-5 flex items-center gap-2 text-sm font-semibold text-ink">
              <TrendingUp className="h-4 w-4 text-faint" />
              <span>Hiring activity</span>
            </h2>
            {hiring_activity && hiring_activity.length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={hiring_activity} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}>
                  <defs>
                    <linearGradient id="companyHiringColor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#82B4FF" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#82B4FF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(243,246,252,0.08)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#828FA6" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#828FA6" }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      background: "#1C2534",
                      border: "1px solid rgba(243,246,252,0.08)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#F3F6FC"
                    }}
                  />
                  <Area type="monotone" dataKey="postings" stroke="#82B4FF" strokeWidth={2} fillOpacity={1} fill="url(#companyHiringColor)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[180px] items-center justify-center text-xs text-faint">
                No hiring history available.
              </div>
            )}
          </div>

          {/* Open Internships Listings */}
          <div className="space-y-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
              <Briefcase className="h-4 w-4 text-faint" />
              <span>Open internships ({open_internships.length})</span>
            </h2>

            {open_internships.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {open_internships.map((internship: any) => (
                  <InternshipCard key={internship.id || internship._id} internship={internship} compact />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-line bg-surface px-6 py-16 text-center">
                <Briefcase className="mx-auto mb-3 h-10 w-10 text-faint opacity-40" />
                <p className="text-xs text-mist">No active openings right now. Check back later.</p>
              </div>
            )}
          </div>

        </div>

        {/* Sidebar details */}
        <div className="space-y-6 lg:col-span-1">

          {/* Top Locations */}
          <div className="rounded-2xl border border-line bg-surface p-6">
            <h3 className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-ink">
              <MapPin className="h-4 w-4 text-faint" />
              <span>Hiring locations</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {locations && locations.length > 0 ? (
                locations.map((loc: any) => (
                  <span
                    key={loc.name}
                    className="rounded-lg border border-line bg-raised px-2.5 py-1 text-[11px] font-semibold text-ink"
                  >
                    {loc.name} ({loc.count})
                  </span>
                ))
              ) : (
                <span className="text-xs text-faint">No location data yet.</span>
              )}
            </div>
          </div>

          {/* Demand Skills */}
          <div className="rounded-2xl border border-line bg-surface p-6">
            <h3 className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Tag className="h-4 w-4 text-faint" />
              <span>Skills in demand</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {skills_in_demand && skills_in_demand.length > 0 ? (
                skills_in_demand.map((sk: any) => (
                  <span
                    key={sk.name}
                    className="rounded-lg border border-line bg-raised px-2.5 py-1 text-[11px] font-semibold text-ink"
                  >
                    {sk.name} ({sk.count})
                  </span>
                ))
              ) : (
                <span className="text-xs text-faint">No skills data yet.</span>
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
