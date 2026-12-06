import { applicationFor, endOfDeadline, programDate, programs, roundStatus, statusLabels } from "./programs";
import { internshipStatus, sourceDeadline } from "./public-internships";
import type { PublicSnapshot } from "./public-internships";
import type { TrackerItem } from "./tracker";

export const day = 24 * 60 * 60 * 1000;

export type OpportunityAvailability = {
  item: TrackerItem;
  status: string;
  applyPath?: string;
  deadline?: { value: string; label: string; cutoff: number };
};

export function opportunityAvailability(snapshot: PublicSnapshot | null, now: number): OpportunityAvailability[] {
  const internships: OpportunityAvailability[] = (snapshot?.listings ?? []).map((job) => {
    const status = internshipStatus(job, now);
    return {
      item: { kind: "internship", id: job.id, title: job.title, organization: job.employer },
      status: { open: "Open", closed: "Closed", stale: "Link needs a fresh check" }[status],
      applyPath: status === "open" ? `/internships/${job.id}/apply` : undefined,
      deadline: job.deadline ? {
        value: job.deadline_date || job.deadline,
        label: sourceDeadline(job.deadline, job.deadline_date),
        cutoff: Date.parse(job.deadline),
      } : undefined,
    };
  });
  const programRounds: OpportunityAvailability[] = programs.flatMap((program) => program.rounds.map((round) => ({
    item: { kind: "program", id: program.id, roundId: round.id, title: `${program.title} · ${round.label}`, organization: program.organizer },
    status: statusLabels[roundStatus(round, now)],
    applyPath: applicationFor(round, now) ? `/programs/${program.id}/${round.id}/apply` : undefined,
    deadline: round.deadline ? {
      value: round.deadline,
      label: `${programDate(round.deadline, round.deadlineZone)}${round.deadlineZone ? ` (${round.deadlineZone})` : ""}`,
      cutoff: endOfDeadline(round),
    } : undefined,
  })));
  return [...internships, ...programRounds];
}

export function closingSoon(opportunities: OpportunityAvailability[], now: number) {
  return opportunities.flatMap((opportunity) => {
    const { deadline, applyPath } = opportunity;
    if (!applyPath || !deadline || deadline.cutoff <= now || deadline.cutoff > now + 7 * day) return [];
    return [{ ...opportunity, applyPath, deadline }];
  }).sort((a, b) => a.deadline.cutoff - b.deadline.cutoff);
}
