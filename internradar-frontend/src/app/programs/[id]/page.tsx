import Link from "next/link";
import { notFound } from "next/navigation";
import { SaveOpportunity } from "@/components/tracker/SaveOpportunity";
import { applicationFor, programDate, programs, roundStatus, statusLabels } from "@/lib/programs";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const program = programs.find((entry) => entry.id === id);
  return { title: program ? `${program.title} · ${program.type} | InternRadar` : "Student programs | InternRadar", description: program?.summary };
}

export default async function ProgramPage({ params }: Props) {
  const { id } = await params;
  const program = programs.find((entry) => entry.id === id);
  if (!program) notFound();
  const now = Date.now();
  return (
    <article className="max-w-3xl">
      <Link href="/programs" className="mb-6 inline-block text-sm text-blue-300 underline">Browse all programs</Link>
      <p className="text-sm font-semibold text-blue-300">{program.type} · {program.organizer}</p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">{program.title}</h1>
      <p className="mt-4 text-slate-200">{program.summary}</p>
      {program.directoryUrl ? <a className="mt-4 inline-block text-sm text-blue-300 underline" href={program.directoryUrl}>Browse official programs</a> : null}
      <div className="mt-8 space-y-4">
        {program.rounds.map((round) => {
          const status = roundStatus(round, now);
          const application = applicationFor(round, now);
          return (
            <section id={`round-${round.id}`} key={round.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="text-xl font-semibold">{round.label}</h2>
              <p className="mt-1 text-sm font-semibold text-blue-300">{statusLabels[status]}</p>
              <dl className="my-5 space-y-3 text-sm text-slate-200">
                <div><dt className="font-semibold">Eligibility</dt><dd className="mt-1">{round.eligibility} <a className="text-blue-300 underline" href={round.eligibilityUrl}>Official requirements</a></dd></div>
                {round.funding ? <div><dt className="font-semibold">Funding</dt><dd>{round.funding}</dd></div> : null}
                {round.allowance ? <div><dt className="font-semibold">Allowance</dt><dd>{round.allowance}</dd></div> : null}
                {round.travel_support ? <div><dt className="font-semibold">Travel support</dt><dd>{round.travel_support}</dd></div> : null}
                {round.accommodation_support ? <div><dt className="font-semibold">Accommodation</dt><dd>{round.accommodation_support}</dd></div> : null}
                {round.opensAt ? <div><dt className="font-semibold">Application opening</dt><dd><time dateTime={round.opensAt}>{programDate(round.opensAt, round.deadlineZone)}</time>{round.deadlineZone ? ` (${round.deadlineZone})` : ""}</dd></div> : null}
                {round.deadline ? <div><dt className="font-semibold">Application deadline</dt><dd><time dateTime={round.deadline}>{programDate(round.deadline, round.deadlineZone)}</time>{round.deadlineZone ? ` (${round.deadlineZone})` : ""}</dd></div> : null}
                <div><dt className="font-semibold">Last checked</dt><dd><time dateTime={round.lastCheckedAt}>{programDate(round.lastCheckedAt.slice(0, 10))}</time></dd></div>
              </dl>
              <div className="flex flex-wrap items-center gap-4">
                {application ? <a className="rounded-lg bg-electric-blue px-4 py-2.5 text-sm font-bold text-background" href={`/programs/${program.id}/${round.id}/apply`}>Apply on organizer’s site</a> : null}
                <SaveOpportunity item={{ kind: "program", id: program.id, roundId: round.id, title: `${program.title} · ${round.label}`, organization: program.organizer }} />
                <a className="text-sm text-blue-300 underline" href={round.officialUrl}>View official program round</a>
              </div>
            </section>
          );
        })}
      </div>
    </article>
  );
}
