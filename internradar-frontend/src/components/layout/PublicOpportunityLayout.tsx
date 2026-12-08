import Link from "next/link";
import { Zap } from "lucide-react";
import { LiquidGlassBar } from "@/components/layout/LiquidGlassBar";

const navigation = [
  ["internships", "Internships"],
  ["programs", "Programs"],
  ["closing-soon", "Closing soon"],
  ["tracker", "Tracker"],
] as const;

export function PublicOpportunityLayout({ children, current }: { children: React.ReactNode; current: typeof navigation[number][0] }) {
  return (
    <div className="discovery-page min-h-screen text-ink [&_:focus-visible]:outline [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-action">
      <a href="#opportunities-content" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:rounded focus:bg-raised focus:p-3">Skip to content</a>
      <header className="glassbar glassbar-public relative z-0 border-b border-line">
        <LiquidGlassBar />
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2 font-bold">
            <span className="rounded-lg bg-electric-blue/20 p-2 text-electric-blue"><Zap aria-hidden="true" className="h-4 w-4" /></span>
            InternRadar
          </Link>
          <nav aria-label="Opportunities" className="flex flex-wrap gap-x-4 text-sm font-medium text-slate-300">
            {navigation.map(([path, label]) => (
              <Link key={path} href={`/${path}`} aria-current={current === path ? "page" : undefined} className={current === path ? "discovery-active py-2 text-white" : "py-2 hover:text-white"}>{label}</Link>
            ))}
          </nav>
        </div>
      </header>
      <main id="opportunities-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-9 sm:px-8 sm:py-14">{children}</main>
    </div>
  );
}
