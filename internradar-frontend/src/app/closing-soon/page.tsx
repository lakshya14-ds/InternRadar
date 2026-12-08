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
      <h1 className="text-3xl font-medium tracking-tight text-ink sm:text-4xl">Closing soon</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist sm:text-base">Open internships and student program rounds with official deadlines in the next seven days.</p>
      {!snapshot ? <p role="status" className="mt-4 text-sm text-deadline">Employer deadlines are temporarily unavailable.</p> : null}
      {opportunities.length ? (
        <ul className="mt-7 grid gap-4 md:grid-cols-2">
          {opportunities.map(({ item, applyPath, deadline }) => (
            <li key={trackerKey(item)} className="discovery-pane min-w-0 rounded-2xl p-5">
              <h2 className="text-[17px] font-semibold leading-snug text-ink"><Link className="hover:text-action" href={trackerDetail(item)}>{item.title}</Link></h2>
              <p className="mt-1 text-sm text-mist">{item.organization}</p>
              <p className="mt-3 text-sm font-medium text-deadline">Apply by <time dateTime={deadline.value}>{deadline.label}</time></p>
              <a className="mt-3 inline-block text-sm font-semibold text-action hover:underline" href={applyPath}>Apply on official site</a>
            </li>
          ))}
        </ul>
      ) : <p className="discovery-pane mt-7 rounded-2xl p-5 text-mist">No verified deadlines in the next seven days.</p>}
    </PublicOpportunityLayout>
  );
}
