import { applicationFor, programs } from "@/lib/programs";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; roundId: string }> }) {
  const { id, roundId } = await params;
  const program = programs.find((entry) => entry.id === id);
  const round = program?.rounds.find((entry) => entry.id === roundId);
  if (!round) return new Response(null, { status: 404 });
  return new Response(null, {
    status: 307,
    headers: {
      Location: applicationFor(round, Date.now()) ?? `/programs/${id}#round-${roundId}`,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
