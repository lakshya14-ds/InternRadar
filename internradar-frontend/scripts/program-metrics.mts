import { programs, roundStatus, statusLabels } from "../src/lib/programs.ts";

const now = Date.now();
const counts = Object.fromEntries(Object.values(statusLabels).map((label) => [label, 0])) as Record<string, number>;
for (const program of programs) {
  for (const round of program.rounds) counts[statusLabels[roundStatus(round, now)]] += 1;
}
console.log(JSON.stringify({ asOf: new Date(now).toISOString(), programs: programs.length, rounds: counts }));
