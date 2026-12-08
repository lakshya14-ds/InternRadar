"use client";

import Link from "next/link";
import { SessionProvider, useSession } from "next-auth/react";

function AccountLinks() {
  const { data: session } = useSession();
  const action = "whitespace-nowrap rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold text-ink ring-1 ring-inset ring-white/20 transition-colors hover:bg-white/20 max-[360px]:px-3";
  if (session) return <Link href="/dashboard" className={action}>Dashboard</Link>;
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <Link href="/login" className="whitespace-nowrap px-2 py-2 text-xs font-semibold text-on-surface-variant hover:text-white max-[360px]:px-1">Sign In</Link>
      <Link href="/signup" className={action}>Sign Up</Link>
    </div>
  );
}

export function HomeAccountLinks() {
  return <SessionProvider><AccountLinks /></SessionProvider>;
}
