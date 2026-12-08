"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

export function InternshipFilters({ children }: { children: ReactNode }) {
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) form.current?.reset();
    }
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  return (
    <form ref={form} action="/internships" role="search" aria-label="Filter internships" autoComplete="off" className="discovery-filter my-5 rounded-2xl p-4 md:my-6 md:p-5">
      {children}
    </form>
  );
}
