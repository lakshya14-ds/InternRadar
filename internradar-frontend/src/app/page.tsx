import Link from "next/link";
import { ArrowRight, Search, Zap } from "lucide-react";
import { HomeAccountLinks } from "@/components/layout/HomeAccountLinks";
import { ShaderBackground } from "@/components/ui/ShaderBackground";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#040108] text-[#ecdef1] overflow-x-hidden relative font-body-md selection:bg-electric-blue/30 selection:text-white">
      {/* Global Shader Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <ShaderBackground mode="technical-nebula" opacity={0.65} />
        <div className="absolute inset-0 bg-gradient-to-br from-[#270048]/20 via-transparent to-[#0f172a]/20 pointer-events-none" />
      </div>

      <div className="relative z-10">
        {/* Navigation */}
        <header className="fixed top-0 left-0 right-0 z-50 bg-[#040108]/40 backdrop-blur-xl border-b border-border-glass">
          <div className="max-w-max-width mx-auto px-6 h-16 flex justify-between items-center">
            <div className="flex items-center gap-8">
              <Link href="/" className="font-headline-lg text-xl font-bold tracking-tight text-white flex items-center gap-2 hover:opacity-90 transition-opacity">
                <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-electric-blue to-soft-violet flex items-center justify-center shadow-lg">
                  <Zap className="w-4 h-4 text-white fill-current" />
                </span>
                <span>InternRadar</span>
              </Link>
              <nav className="hidden md:flex gap-6">
                <Link href="/internships" className="text-on-surface-variant hover:text-white transition-colors text-xs font-semibold uppercase tracking-wider">Internships</Link>
                <Link href="/programs" className="text-on-surface-variant hover:text-white transition-colors text-xs font-semibold uppercase tracking-wider">Programs</Link>
              </nav>
            </div>
            <HomeAccountLinks />
          </div>
        </header>

        {/* Hero Section */}
        <section className="relative pt-40 pb-28 px-6 max-w-7xl mx-auto flex flex-col items-center justify-center text-center">
          <h1 className="text-4xl md:text-7xl font-extrabold tracking-tight leading-tight text-white mb-6">
            Find your next <span className="text-electric-blue">internship.</span>
          </h1>
          <p className="text-sm md:text-base text-on-surface-variant max-w-xl mb-8 leading-relaxed">
            Explore internships in India and abroad, with application links checked against employers’ official job boards.
          </p>

          <Link href="/internships" className="inline-flex items-center gap-2 rounded-xl bg-electric-blue px-6 py-3 font-bold text-background hover:bg-blue-400 mb-8">
            Browse Opportunities <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
          <nav aria-label="Student opportunities" className="mb-8 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-semibold text-blue-300 underline underline-offset-4">
            <Link href="/programs">Browse student programs</Link>
            <Link href="/closing-soon">Closing soon</Link>
            <Link href="/tracker">Tracker</Link>
          </nav>

          <form action="/internships" className="flex w-full max-w-lg items-center gap-2 rounded-xl border border-border-glass bg-[#09080e]/90 p-2">
            <label htmlFor="home-search" className="sr-only">Search by role or employer</label>
            <Search aria-hidden="true" className="ml-2 h-5 w-5 shrink-0 text-on-surface-variant" />
            <input id="home-search" name="q" maxLength={100} type="search" placeholder="Search by role or employer"
              className="min-w-0 flex-1 bg-transparent px-2 py-2 text-sm text-white" />
            <button type="submit" className="shrink-0 rounded-lg border border-border-glass px-3 py-2 text-sm font-semibold text-white hover:bg-white/10">
              Search
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
