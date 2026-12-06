import { internshipStatus, readPublicSnapshot } from "@/lib/public-internships";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response(null, { status: 404 });
  const snapshot = await readPublicSnapshot();
  const job = snapshot?.listings.find((entry) => entry.id === id);
  const destination = job && internshipStatus(job, Date.now()) === "open"
    ? job.final_destination : `/internships/${id}`;
  return new Response(null, {
    status: 307,
    headers: { Location: destination, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
