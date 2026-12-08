"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid
} from "recharts";
import { statsApi, internshipsApi } from "@/lib/api";
import { InternshipCard } from "@/components/internships/InternshipCard";
import { getInternshipId } from "@/lib/utils";
import { useTracker } from "@/lib/use-tracker";
import { trackerKey } from "@/lib/tracker";

const keepGoing = [
  { href: "/internships", title: "Browse internships", body: "Open roles from official employer boards." },
  { href: "/programs", title: "Student programs", body: "Research, fellowships, and open-source rounds." },
  { href: "/closing-soon", title: "Closing soon", body: "Official deadlines in the next seven days." },
  { href: "/tracker", title: "Application tracker", body: "Saved roles and stages, kept in this browser." },
];

export default function DashboardPage() {
  const { data: session } = useSession();
  const name = session?.user?.name || "Candidate";
  const { entries, state: trackerState } = useTracker();

  const { data: stats } = useQuery({
    queryKey: ["stats"],
    queryFn: statsApi.get,
  });

  const { data: latest } = useQuery({
    queryKey: ["internships", "latest"],
    queryFn: () => internshipsApi.latest(3),
  });

  const categoryData = stats?.categories?.slice(0, 7).map((c) => ({
    name: c.category?.split(" ")[0] || "Other",
    count: c.count,
  })) ?? [];

  return (
    <div className="mx-auto max-w-7xl space-y-10 pb-16">
      <header className="mx-auto mb-2 max-w-6xl pt-2">
        <h1 className="mb-2 text-3xl font-medium tracking-tight text-ink">
          Dashboard
        </h1>
        <p className="text-sm font-medium text-mist md:text-base">
          {session ? `Welcome back, ${name.split(" ")[0]}.` : "Sign in to sync bookmarks and alerts across devices."}
          {stats?.new_today != null ? ` ${stats.new_today} new matches today.` : ""}
        </p>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 md:grid-cols-12">
        <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-line bg-surface p-6 md:col-span-8">
          <div className="w-full">
            <div className="mb-6 flex items-start justify-between">
              <div>
                <h2 className="mb-1 text-lg font-semibold text-ink">Application pipeline</h2>
                <p className="text-xs font-medium text-mist">Open roles by category</p>
              </div>
            </div>

            {categoryData.length ? (
              <div className="mt-4 flex h-56 w-full items-end">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(243,246,252,0.08)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#828FA6" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#828FA6" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        background: "#1C2534",
                        border: "1px solid rgba(243,246,252,0.08)",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "#F3F6FC"
                      }}
                    />
                    <Bar dataKey="count" fill="#82B4FF" radius={[6, 6, 0, 0]}>
                      {categoryData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={index === categoryData.length - 1 ? "#82B4FF" : "rgba(130, 180, 255, 0.35)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="rounded-xl border border-line bg-raised p-5 text-sm text-mist">
                Category data isn&apos;t available yet.
              </p>
            )}
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-6 md:col-span-4">
          <div>
            <h2 className="mb-1 text-lg font-semibold text-ink">Keep going</h2>
            <p className="mb-4 text-xs font-medium text-mist">Your next step, in one place</p>
            <ul className="space-y-3">
              {keepGoing.map((item) => (
                <li key={item.href} className="rounded-xl border border-line bg-raised p-4">
                  <Link href={item.href} className="text-sm font-semibold text-ink hover:text-action">
                    {item.title}
                  </Link>
                  <p className="mt-1 text-xs leading-relaxed text-mist">{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <section className="mx-auto max-w-6xl">
        <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
          <h2 className="text-lg font-semibold text-ink">Top matches</h2>
          <Link href="/internships" className="flex items-center gap-1 text-xs font-semibold text-action hover:underline">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {latest?.slice(0, 3).map((job) => (
            <InternshipCard key={getInternshipId(job)} internship={job} />
          )) ?? (
            [...Array(3)].map((_, i) => (
              <div key={i} className="h-60 rounded-2xl border border-line bg-surface" />
            ))
          )}
        </div>
        {latest && !latest.length ? (
          <p className="mt-4 rounded-xl border border-line bg-surface p-5 text-sm text-mist">
            No matches yet. Try the verified employer feed instead.
          </p>
        ) : null}
      </section>

      <section className="mx-auto max-w-6xl rounded-2xl border border-line bg-surface p-6">
        <div className="mb-4 flex items-center justify-between border-b border-line pb-4">
          <h2 className="text-lg font-semibold text-ink">Your tracker</h2>
          <Link href="/tracker" className="flex items-center gap-1 text-xs font-semibold text-action hover:underline">
            Open tracker <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {trackerState === "loading" ? (
          <p role="status" className="text-sm text-mist">Loading your tracker…</p>
        ) : entries.length ? (
          <ul className="divide-y divide-line">
            {entries.slice(0, 5).map((entry) => (
              <li key={trackerKey(entry)} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{entry.title}</p>
                  <p className="truncate text-xs text-mist">{entry.organization}</p>
                </div>
                <p className="text-xs font-medium text-mist">{entry.stage}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-mist">
            Nothing saved yet. Choose Save on any opportunity to track it here.
          </p>
        )}
      </section>
    </div>
  );
}
