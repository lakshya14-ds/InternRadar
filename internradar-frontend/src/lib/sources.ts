// Static outbound links for the "Explore more internship sources" section.
// These are ordinary external links. HiringCafe, Wellfound, YC Jobs, AICTE,
// and LFX Mentorship are browse-only: InternRadar performs no automated
// imports from them and makes no ingestion requests to their hosts. A portal
// browse link must never appear as a job's Apply button or count as a
// verified listing.

export interface ExploreSource {
  name: string;
  href: string;
  linkLabel: string;
  blurb: string;
  live?: boolean;
}

export const exploreSources: ExploreSource[] = [
  {
    name: "Himalayas",
    href: "https://himalayas.app/jobs",
    linkLabel: "Browse on Himalayas",
    blurb: "Remote internships from the official Himalayas API, listed below with Apply via Himalayas.",
    live: true,
  },
  {
    name: "We Work Remotely",
    href: "https://weworkremotely.com/",
    linkLabel: "Browse on We Work Remotely",
    blurb: "Remote roles from the public WWR feed; employer routes below are verified against official boards.",
    live: true,
  },
  {
    name: "HiringCafe",
    href: "https://hiringcafe.com/",
    linkLabel: "Browse on HiringCafe",
    blurb: "Browse-only portal. Open it directly to search their listings.",
  },
  {
    name: "Wellfound",
    href: "https://wellfound.com/jobs",
    linkLabel: "Browse on Wellfound",
    blurb: "Browse-only portal. Open it directly to search startup roles.",
  },
  {
    name: "Y Combinator Jobs",
    href: "https://www.ycombinator.com/jobs",
    linkLabel: "Browse on Y Combinator",
    blurb: "Browse-only portal. Open it directly to search YC startup jobs.",
  },
  {
    name: "AICTE Internship Portal",
    href: "https://internship.aicte-india.org/internships",
    linkLabel: "Browse on AICTE",
    blurb: "Browse-only portal. India's official internship portal; applying needs a student account.",
  },
  {
    name: "LFX Mentorship",
    href: "https://mentorship.linuxfoundation.org/programs",
    linkLabel: "Browse on LFX",
    blurb: "Browse-only portal. Open-source mentorship terms; open it directly to see accepting programs.",
  },
];
