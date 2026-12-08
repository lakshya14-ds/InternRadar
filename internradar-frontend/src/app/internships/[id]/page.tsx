import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { SaveOpportunity } from "@/components/tracker/SaveOpportunity";
import { internshipStatus, providerNames, publicDate, publicDeadline, publicLocation, readPublicSnapshot } from "@/lib/public-internships";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const snapshot = await readPublicSnapshot();
  const job = snapshot?.listings.find((entry) => entry.id === id);
  return { title: job ? `${job.title} at ${job.employer} | InternRadar` : "Internship | InternRadar" };
}

export default async function InternshipPage({ params }: Props) {
  const [{ id }, snapshot] = await Promise.all([params, readPublicSnapshot()]);
  const back = (
    <Link href="/internships" className="mb-6 inline-flex items-center gap-2 text-sm text-blue-300 hover:underline">
      <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to internships
    </Link>
  );
  if (!snapshot) {
    return <>{back}<p>The internship feed is temporarily unavailable. Please try again later.</p></>;
  }
  const job = snapshot.listings.find((entry) => entry.id === id);
  if (!job) notFound();
  const status = internshipStatus(job, Date.now());
  const feedback = process.env.INTERNRADAR_FEEDBACK_EMAIL;
  const reportLink = feedback && /^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(feedback)
    ? `mailto:${feedback}?subject=${encodeURIComponent(`Broken InternRadar link · ${job.id}`)}&body=${encodeURIComponent(`InternRadar listing: /internships/${job.id}\nPlease describe what happened:\n`)}`
    : null;

  return (
    <>
      {back}
      <article className="max-w-3xl rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-9">
        <p className="mb-3 text-sm font-semibold text-blue-300">{job.employer} <span aria-hidden="true">·</span> Internship</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{job.title}</h1>
        <p className="mt-3 text-slate-200">{publicLocation(job)}{job.work_mode ? ` · ${job.work_mode}` : ""}</p>
        <dl className="my-7 space-y-3 border-y border-white/10 py-5 text-sm text-slate-200">
          <div><dt className="font-semibold">Source</dt><dd>{providerNames[job.provider]}</dd></div>
          <div><dt className="font-semibold">Link last checked</dt><dd><time dateTime={job.last_verified_at}>{publicDate(job.last_verified_at)}</time></dd></div>
          <div><dt className="font-semibold">Eligibility</dt><dd>{job.eligibility || "Eligibility not specified"}</dd></div>
          {job.posted_at ? <div><dt className="font-semibold">Posted</dt><dd><time dateTime={job.posted_at}>{publicDate(job.posted_at)}</time></dd></div> : null}
          {job.stipend ? <div><dt className="font-semibold">Stipend</dt><dd>{job.stipend}</dd></div> : null}
          {job.compensation ? <div><dt className="font-semibold">Compensation</dt><dd>{job.compensation}</dd></div> : null}
          {job.deadline ? <div><dt className="font-semibold">Application deadline</dt><dd><time dateTime={job.deadline_date || job.deadline}>{publicDeadline(job.deadline, job.deadline_date)}</time></dd></div> : null}
          {job.discovered_via === "weworkremotely" && job.attribution_url ? (
            <div><dt className="font-semibold">Discovered via</dt><dd><a href={job.attribution_url} target="_blank" rel="noopener noreferrer" className="text-blue-300 underline">We Work Remotely listing</a></dd></div>
          ) : null}
          {job.posting_url ? (
            <div><dt className="font-semibold">Official posting</dt><dd><a className="text-blue-300 underline" href={job.posting_url}>Open the official posting</a></dd></div>
          ) : null}
        </dl>
        {status === "open" ? (
          <div className="flex flex-wrap items-center gap-3">
            <a href={`/internships/${job.id}/apply`} className="inline-flex items-center gap-2 rounded-lg bg-electric-blue px-5 py-3 text-sm font-bold text-background hover:bg-blue-400">
              Apply at employer <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </a>
            <SaveOpportunity item={{ kind: "internship", id: job.id, title: job.title, organization: job.employer }} />
          </div>
        ) : (
          <div className="rounded-lg border border-white/10 p-4">
            <p className="font-semibold">{status === "closed" ? "Applications closed" : "Application link needs a fresh check"}</p>
            {status === "stale" ? <p className="mt-1 text-sm text-slate-300">Check back after the next feed refresh.</p> : null}
          </div>
        )}
        {reportLink ? (
          <p className="mt-5 text-sm"><a className="text-blue-300 underline" href={reportLink}>Report a broken link</a></p>
        ) : null}
      </article>
    </>
  );
}
