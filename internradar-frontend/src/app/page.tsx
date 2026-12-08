import Link from "next/link";
import { ArrowRight, Bookmark, CalendarClock, GraduationCap, Search, Zap } from "lucide-react";
import { HomeAccountLinks } from "@/components/layout/HomeAccountLinks";
import { LiquidGlassBar } from "@/components/layout/LiquidGlassBar";
import { workModes } from "@/lib/employer-snapshot.mjs";

const paths = [
  {
    href: "/programs",
    title: "Student programs",
    description: "Research, fellowships and open source",
    icon: GraduationCap,
  },
  {
    href: "/closing-soon",
    title: "Closing soon",
    description: "Deadlines in the next seven days",
    icon: CalendarClock,
  },
  {
    href: "/tracker",
    title: "Application tracker",
    description: "Keep your shortlist and application stages",
    icon: Bookmark,
  },
];

export default function LandingPage() {
  return (
    <div className="discovery-home min-h-screen text-ink">
      <a href="#home-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-raised focus:px-4 focus:py-2">
        Skip to content
      </a>
      <header className="glassbar glassbar-public fixed left-0 right-0 top-0 z-50 border-b border-border-glass">
        <LiquidGlassBar refract />
        <div className="mx-auto flex h-16 max-w-max-width items-center justify-between px-6 max-[360px]:px-3">
          <div className="flex items-center gap-8">
            <Link href="/" className="font-headline-lg flex items-center gap-2 text-xl font-bold tracking-tight text-white transition-opacity hover:opacity-90">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10">
                <Zap aria-hidden="true" className="h-4 w-4 text-mist" />
              </span>
              <span>InternRadar</span>
            </Link>
            <nav aria-label="Main navigation" className="hidden gap-6 md:flex">
              <Link href="/internships" className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant transition-colors hover:text-white">Internships</Link>
              <Link href="/programs" className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant transition-colors hover:text-white">Programs</Link>
            </nav>
          </div>
          <HomeAccountLinks />
        </div>
      </header>

      <main id="home-content" tabIndex={-1} className="mx-auto max-w-[88rem] px-4 pb-12 pt-20 sm:px-8 lg:pt-24">
        <section className="discovery-hero grid items-center overflow-hidden rounded-[1.25rem] sm:rounded-3xl" aria-labelledby="home-title">
          <div className="relative z-10 min-w-0 px-4 pb-32 pt-6 min-[361px]:px-6 sm:max-w-[38rem] sm:px-10 sm:py-14 lg:px-14 lg:py-16">
            <h1 id="home-title" className="max-w-[13ch] text-[clamp(2.25rem,5.8vw,4.5rem)] font-semibold leading-[1.03] tracking-[-0.035em] text-white">
              Find your next internship
            </h1>
            <p className="mt-4 max-w-[27rem] text-pretty text-base leading-relaxed text-slate-200 sm:text-lg">
              Search roles in India and abroad and see where to apply.
            </p>
            <form action="/internships" role="search" aria-label="Search internships" className="discovery-search mt-6 flex w-full max-w-lg items-center gap-2 rounded-2xl p-2">
              <label htmlFor="home-search" className="sr-only">Search by role or employer</label>
              <Search aria-hidden="true" strokeWidth={1.5} className="ml-1 size-4 shrink-0 text-mist sm:ml-2" />
              <input id="home-search" name="q" maxLength={100} type="search" placeholder="Role or employer"
                className="min-w-0 flex-1 rounded-md bg-transparent py-2.5 text-base text-white placeholder:text-slate-200" />
              <button type="submit" className="discovery-action min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold sm:px-6">
                Search
              </button>
            </form>
            <Link href="/internships" className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium text-white underline decoration-white/40 underline-offset-4 hover:decoration-white sm:text-base">
              Browse all internships <ArrowRight aria-hidden="true" strokeWidth={1.5} className="size-4" />
            </Link>
          </div>
          <picture className="discovery-hero-media">
            <source media="(max-width: 639px)" srcSet="/campus-evening-mobile.webp" />
            <img src="/campus-evening.webp" alt="" width={1536} height={1024} fetchPriority="high" />
          </picture>
        </section>

        <nav aria-label="Explore more on InternRadar" className="mt-4 sm:mt-6">
          <ul className="discovery-paths grid divide-y divide-white/10 rounded-2xl sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {paths.map((path) => (
              <li key={path.href} className="min-w-0">
                <Link href={path.href} className="discovery-path flex h-full min-h-16 items-center gap-3 px-4 py-3 lg:px-6 lg:py-4">
                  <path.icon aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0 text-mist" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink sm:text-base">{path.title}</span>
                    <span className="mt-1 block text-sm leading-snug text-mist">{path.description}</span>
                  </span>
                  <ArrowRight aria-hidden="true" strokeWidth={1.5} className="ml-auto size-4 shrink-0 text-mist" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-6" aria-labelledby="browse-by-mode">
          <h2 id="browse-by-mode" className="w-full text-sm font-medium text-mist sm:w-auto">Browse by work mode</h2>
          {workModes.map((mode) => (
            <Link key={mode} href={{ pathname: "/internships", query: { mode } }} className="inline-flex min-h-11 items-center rounded-sm px-2 text-sm text-ink underline decoration-white/35 underline-offset-4 hover:decoration-white">
              {mode}
            </Link>
          ))}
        </section>
      </main>
    </div>
  );
}
