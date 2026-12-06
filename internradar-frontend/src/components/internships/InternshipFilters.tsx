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
    <form ref={form} action="/internships" autoComplete="off" className="my-7 rounded-2xl border border-white/10 bg-white/[0.03] p-4"
      onChange={(event) => {
        const field = event.target;
        if ((field instanceof HTMLSelectElement && field.name === "mode") ||
          (field instanceof HTMLInputElement && field.name === "india")) {
          event.currentTarget.requestSubmit();
        }
      }}>
      {children}
    </form>
  );
}
