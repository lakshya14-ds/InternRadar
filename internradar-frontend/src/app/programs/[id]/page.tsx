import Link from "next/link";
import { notFound } from "next/navigation";
import { SaveOpportunity } from "@/components/tracker/SaveOpportunity";
import { RoundStatus } from "@/components/programs/RoundStatus";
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
      <Link href="/programs" className="mb-6 inline-block text-sm text-action hover:underline">Browse all programs</Link>
      <p className="text-sm font-semibold text-action">{program.type} <span aria-hidden="true">·</span> {program.organizer}</p>
      <h1 className="mt-3 break-words text-3xl font-medium tracking-tight text-ink sm:text-4xl">{program.title}</h1>
      <p className="mt-4 leading-relaxed text-mist">{program.summary}</p>
      {program.directoryUrl ? (
        <a className="mt-4 inline-block text-sm text-action underline underline-offset-4" href={program.directoryUrl}>Browse official programs</a>
      ) : null}
      <div className="mt-8 space-y-4">
        {program.rounds.map((round) => {
          const status = roundStatus(round, now);
          const application = applicationFor(round, now);
          return (
            <section id={`round-${round.id}`} key={round.id} className="discovery-pane scroll-mt-6 rounded-2xl p-5">
              <h2 className="text-xl font-semibold text-ink">{round.label}</h2>
              <p className="mt-2 text-sm"><RoundStatus status={status} label={statusLabels[status]} /></p>
              <dl className="my-5 space-y-3 text-sm text-mist">
                <div><dt className="font-semibold text-ink">Eligibility</dt><dd className="mt-1 leading-relaxed">{round.eligibility} <a className="text-action underline underline-offset-4" href={round.eligibilityUrl}>Official requirements</a></dd></div>
                {round.funding ? <div><dt className="font-semibold text-ink">Funding</dt><dd className="mt-1 leading-relaxed">{round.funding}</dd></div> : null}
                {round.allowance ? <div><dt className="font-semibold text-ink">Allowance</dt><dd className="mt-1 leading-relaxed">{round.allowance}</dd></div> : null}
                {round.travel_support ? <div><dt className="font-semibold text-ink">Travel support</dt><dd className="mt-1 leading-relaxed">{round.travel_support}</dd></div> : null}
                {round.accommodation_support ? <div><dt className="font-semibold text-ink">Accommodation</dt><dd className="mt-1 leading-relaxed">{round.accommodation_support}</dd></div> : null}
                {round.opensAt ? <div><dt className="font-semibold text-ink">Application opening</dt><dd className="mt-1"><time dateTime={round.opensAt}>{programDate(round.opensAt, round.deadlineZone)}</time>{round.deadlineZone ? ` (${round.deadlineZone})` : ""}</dd></div> : null}
                {round.deadline ? <div><dt className="font-semibold text-ink">Application deadline</dt><dd className="mt-1 font-medium text-deadline"><time dateTime={round.deadline}>{programDate(round.deadline, round.deadlineZone)}</time>{round.deadlineZone ? ` (${round.deadlineZone})` : ""}</dd></div> : null}
                <div><dt className="font-semibold text-ink">Last checked</dt><dd className="mt-1 font-mono text-[13px]"><time className="whitespace-nowrap" dateTime={round.lastCheckedAt}>{programDate(round.lastCheckedAt.slice(0, 10))}</time></dd></div>
              </dl>
              <div className="flex flex-wrap items-center gap-4">
                {application ? <a className="rounded-lg bg-action px-4 py-2.5 text-sm font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]" href={`/programs/${program.id}/${round.id}/apply`}>Apply on organizer’s site</a> : null}
                <SaveOpportunity item={{ kind: "program", id: program.id, roundId: round.id, title: `${program.title} · ${round.label}`, organization: program.organizer }} />
                <a className="text-sm text-action underline underline-offset-4" href={round.officialUrl}>View official program round</a>
              </div>
            </section>
          );
        })}
      </div>
    </article>
  );
}
