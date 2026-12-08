import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-6 text-center">
      <p className="font-mono text-sm text-faint">404</p>
      <h1 className="mt-3 text-3xl font-medium tracking-tight text-ink">This page doesn&apos;t exist.</h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-mist">
        The listing may have expired, or the address is wrong.
      </p>
      <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
        <Link
          href="/"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-raised px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-line-strong sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" /> Return home
        </Link>
        <Link
          href="/internships"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-action px-5 py-2.5 text-sm font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF] sm:w-auto"
        >
          <Search className="h-4 w-4" /> Browse internships
        </Link>
      </div>
    </div>
  );
}
