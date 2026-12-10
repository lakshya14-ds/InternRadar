import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { notFound } from "next/navigation";
import { SaveOpportunity } from "@/components/tracker/SaveOpportunity";
import { advertisedBatch } from "@/lib/internship-facts";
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
    <Link href="/internships" className="mb-6 inline-flex items-center gap-2 text-sm text-action hover:underline">
      <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to internships
    </Link>
  );
  if (!snapshot) {
    return <>{back}<p className="text-mist">The internship feed is temporarily unavailable. Please try again later.</p></>;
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
      <article className="discovery-pane max-w-3xl rounded-2xl p-5 sm:p-8">
        <p className="mb-3 text-sm font-semibold text-action">{job.employer} <span aria-hidden="true">·</span> Internship</p>
        <h1 className="break-words text-3xl font-medium tracking-tight text-ink sm:text-4xl">{job.title}</h1>
        <p className="mt-3 text-mist">{publicLocation(job)}{job.work_mode ? ` · ${job.work_mode}` : ""}</p>
        <dl className="my-7 space-y-3 border-y border-line py-5 text-sm text-mist">
          <div><dt className="font-semibold text-ink">Source</dt><dd className="mt-0.5">{providerNames[job.provider]}</dd></div>
          <div><dt className="font-semibold text-ink">Link last checked</dt><dd className="mt-0.5 font-mono text-[13px]"><time className="whitespace-nowrap" dateTime={job.last_verified_at}>{publicDate(job.last_verified_at)}</time></dd></div>
          <div><dt className="font-semibold text-ink">Eligibility</dt><dd className="mt-0.5">{job.eligibility || "Eligibility not specified"}</dd></div>
          <div><dt className="font-semibold text-ink">Batch</dt><dd className="mt-0.5">{advertisedBatch(job.eligibility) ?? "Not specified"}</dd></div>
          {job.posted_at ? <div><dt className="font-semibold text-ink">Posted</dt><dd className="mt-0.5"><time dateTime={job.posted_at}>{publicDate(job.posted_at)}</time></dd></div> : null}
          {job.stipend ? <div><dt className="font-semibold text-ink">Stipend</dt><dd className="mt-0.5">{job.stipend}</dd></div> : null}
          {job.compensation ? <div><dt className="font-semibold text-ink">Compensation</dt><dd className="mt-0.5">{job.compensation}</dd></div> : null}
          {job.deadline ? <div><dt className="font-semibold text-ink">Application deadline</dt><dd className="mt-0.5 font-medium text-deadline"><time dateTime={job.deadline_date || job.deadline}>{publicDeadline(job.deadline, job.deadline_date)}</time></dd></div> : null}
          {job.discovered_via === "weworkremotely" && job.attribution_url ? (
            <div><dt className="font-semibold text-ink">Discovered via</dt><dd className="mt-0.5"><a href={job.attribution_url} target="_blank" rel="noopener noreferrer" className="text-action underline underline-offset-4">We Work Remotely listing</a></dd></div>
          ) : null}
          {job.posting_url ? (
            <div><dt className="font-semibold text-ink">Official posting</dt><dd className="mt-0.5"><a href={job.posting_url} target="_blank" rel="noopener noreferrer" className="text-action underline underline-offset-4">Open the official posting</a></dd></div>
          ) : null}
        </dl>
        {status === "open" ? (
          <div className="flex flex-wrap items-center gap-3">
            <a href={`/internships/${job.id}/apply`} className="inline-flex h-12 items-center gap-2 rounded-lg bg-action px-6 text-[15px] font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]">
              Apply at employer <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </a>
            <SaveOpportunity item={{ kind: "internship", id: job.id, title: job.title, organization: job.employer }} />
          </div>
        ) : (
          <div className="rounded-xl border border-line bg-raised p-5">
            <p className="font-semibold text-ink">{status === "closed" ? "Applications closed" : "Application link needs a fresh check"}</p>
            {status === "stale" ? <p className="mt-1 text-sm text-mist">Check back after the next feed refresh.</p> : null}
            <Link href="/internships" className="mt-3 inline-flex items-center gap-2 text-sm text-action hover:underline">
              <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to internships
            </Link>
          </div>
        )}
        {reportLink ? (
          <p className="mt-5 text-sm"><a className="text-action underline underline-offset-4" href={reportLink}>Report a broken link</a></p>
        ) : null}
      </article>
    </>
  );
}
