"use client";

import Link from "next/link";
import { SessionProvider, useSession } from "next-auth/react";

function AccountLinks() {
  const { data: session } = useSession();
  const action = "rounded-xl bg-electric-blue px-4 py-2.5 text-xs font-bold text-background hover:bg-blue-400";
  if (session) return <Link href="/dashboard" className={action}>Dashboard</Link>;
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <Link href="/login" className="px-2 py-2 text-xs font-semibold text-on-surface-variant hover:text-white">Sign In</Link>
      <Link href="/signup" className={action}>Sign Up</Link>
    </div>
  );
}

export function HomeAccountLinks() {
  return <SessionProvider><AccountLinks /></SessionProvider>;
}
