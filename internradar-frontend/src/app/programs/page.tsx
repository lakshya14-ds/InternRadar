import type { Metadata } from "next";
import Link from "next/link";
import { programDate, programs, programTypes, roundStatus, statusLabels } from "@/lib/programs";
import { RoundStatus } from "@/components/programs/RoundStatus";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Student programs | InternRadar",
  description: "Browse official research programs, fellowships and open-source opportunities for students.",
};

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const selected = (await searchParams).type;
  const type = programTypes.find((value) => value === selected) ?? "";
  const now = Date.now();
  const order = { open: 0, upcoming: 1, "needs-check": 2, "dates-not-announced": 3, closed: 4 };
  const entries = programs.filter((program) => !type || program.type === type).map((program) => {
    const featured = program.rounds.map((round) => ({ round, status: roundStatus(round, now) }))
      .sort((a, b) => order[a.status] - order[b.status])[0];
    return { program, round: featured?.round, status: featured?.status ?? "needs-check" as const };
  }).sort((a, b) => order[a.status] - order[b.status]);

  return (
    <>
      <h1 className="text-3xl font-medium tracking-tight text-ink sm:text-4xl">Student programs</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist sm:text-base">Explore research programs, fellowships and open-source opportunities from official organizers.</p>
      <form action="/programs" className="my-6 flex flex-wrap items-end gap-3">
        <label className="grid gap-1.5 text-sm font-medium text-ink">
          Program type
          <select name="type" defaultValue={type} className="rounded-lg border border-line bg-raised px-3 py-2.5 text-sm text-ink">
            <option value="">All types</option>
            {programTypes.map((option) => <option key={option}>{option}</option>)}
          </select>
        </label>
        <button className="rounded-lg border border-line bg-raised px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-line-strong">Filter programs</button>
      </form>
      <ul className="grid gap-4 md:grid-cols-2">
        {entries.map(({ program, round, status }) => (
          <li key={program.id} className="discovery-pane min-w-0 rounded-2xl p-5">
            <p className="text-sm text-mist">{program.type} <span aria-hidden="true">·</span> <RoundStatus status={status} label={statusLabels[status]} /></p>
            <h2 className="mt-2 text-xl font-semibold text-ink">
              <Link href={`/programs/${program.id}`} className="hover:text-action">{program.title}</Link>
            </h2>
            <p className="mt-1 text-sm text-mist">{program.organizer}{round ? <> <span aria-hidden="true">·</span> {round.label}</> : null}</p>
            <p className="mt-3 text-[15px] leading-relaxed text-mist">{program.summary}</p>
            {round?.deadline && status === "open" ? (
              <p className="mt-3 text-sm font-medium text-deadline">Apply by <time dateTime={round.deadline}>{programDate(round.deadline, round.deadlineZone)}</time>{round.deadlineZone ? ` (${round.deadlineZone})` : ""}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}
