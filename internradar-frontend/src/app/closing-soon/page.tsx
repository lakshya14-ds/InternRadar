import type { Metadata } from "next";
import Link from "next/link";
import { PublicOpportunityLayout } from "@/components/layout/PublicOpportunityLayout";
import { closingSoon, opportunityAvailability } from "@/lib/opportunity-availability";
import { readPublicSnapshot } from "@/lib/public-internships";
import { trackerDetail, trackerKey } from "@/lib/tracker";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Closing soon | InternRadar" };

export default async function ClosingSoonPage() {
  const snapshot = await readPublicSnapshot();
  const now = Date.now();
  const opportunities = closingSoon(opportunityAvailability(snapshot, now), now);

  return (
    <PublicOpportunityLayout current="closing-soon">
      <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Closing soon</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">Open internships and student program rounds with official deadlines in the next seven days.</p>
      {!snapshot ? <p role="status" className="mt-4 text-sm text-amber-200">Employer deadlines are temporarily unavailable.</p> : null}
      {opportunities.length ? (
        <ul className="mt-7 grid gap-4 md:grid-cols-2">
          {opportunities.map(({ item, applyPath, deadline }) => (
            <li key={trackerKey(item)} className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-lg font-semibold"><Link className="hover:underline" href={trackerDetail(item)}>{item.title}</Link></h2>
              <p className="mt-1 text-sm text-slate-300">{item.organization}</p>
              <p className="mt-3 text-sm text-slate-200">Apply by <time dateTime={deadline.value}>{deadline.label}</time></p>
              <a className="mt-3 inline-block text-sm font-semibold text-blue-300 underline" href={applyPath}>Apply on official site</a>
            </li>
          ))}
        </ul>
      ) : <p className="mt-7 rounded-xl border border-white/10 p-5 text-slate-200">No verified deadlines in the next seven days.</p>}
    </PublicOpportunityLayout>
  );
}
