import type { Metadata } from "next";
import { PublicOpportunityLayout } from "@/components/layout/PublicOpportunityLayout";
import { TrackerList } from "@/components/tracker/TrackerList";
import { opportunityAvailability } from "@/lib/opportunity-availability";
import { readPublicSnapshot } from "@/lib/public-internships";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Application tracker | InternRadar" };

export default async function TrackerPage() {
  const snapshot = await readPublicSnapshot();
  const now = Date.now();

  return (
    <PublicOpportunityLayout current="tracker">
      <h1 className="text-3xl font-medium tracking-tight text-ink sm:text-4xl">Application tracker</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist sm:text-base">
        Your tracker is saved in this browser. Update the application stage here as you hear back or apply.
      </p>
      <TrackerList opportunities={opportunityAvailability(snapshot, now)} feedAvailable={snapshot !== null} now={now} />
    </PublicOpportunityLayout>
  );
}
