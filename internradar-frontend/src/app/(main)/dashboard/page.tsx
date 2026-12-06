"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Briefcase, Building2, Users, Zap, TrendingUp, ArrowRight, RefreshCw, Terminal, Globe, Calendar, ArrowUpRight, MapPin, Sparkles, AlertCircle, MessageSquare, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, AreaChart, Area, CartesianGrid
} from "recharts";
import { statsApi, internshipsApi, usersApi } from "@/lib/api";
import { InternshipCard } from "@/components/internships/InternshipCard";
import { cn, getInternshipId } from "@/lib/utils";

// Simulated recent actions / applications
const RECENT_STATUSES = [
  { company: "Jane Street", status: "Interview", date: "Scheduled for Oct 24", color: "text-[#C084FC] bg-[#C084FC]/10 border-[#C084FC]/20" },
  { company: "Tesla", status: "Applied", date: "Applied 2 days ago", color: "text-[#60A5FA] bg-[#60A5FA]/10 border-[#60A5FA]/20" },
  { company: "Goldman Sachs", status: "Closed", date: "Application closed", color: "text-red-400 bg-red-400/10 border-red-400/20" },
];

const NETWORK_PEERS = [
  { name: "Sarah Jenkins", role: "SWE @ Netflix • Alumni", status: "online", comment: "Just secured interview at Citadel!" },
  { name: "David Ryu", role: "Designer @ Apple • Peer", status: "offline", comment: "Reviewing resume today." }
];

export default function DashboardPage() {
  const { data: session } = useSession();
  const name = session?.user?.name || "Candidate";

  const { data: stats, isLoading: statsLoading } = useQuery({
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
  })) || [
    { name: "Software", count: 420 },
    { name: "AI/ML", count: 310 },
    { name: "Data", count: 220 },
    { name: "Product", count: 180 },
    { name: "UX", count: 140 },
    { name: "Cloud", count: 90 },
    { name: "Security", count: 60 }
  ];

  return (
    <div className="space-y-10 max-w-7xl mx-auto pb-16">
      {/* Header section matching designs */}
      <header className="max-w-6xl mx-auto mb-2 pt-2">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h2 className="font-headline-lg text-[32px] md:text-[40px] leading-tight text-white mb-2 font-bold tracking-tight">
              Welcome back, {name.split(" ")[0]}.
            </h2>
            <p className="text-on-surface-variant text-sm md:text-base flex items-center gap-2 font-semibold">
              Your <span className="text-electric-blue font-bold">AI Radar</span> has found {stats?.new_today || 12} new matches today.
              <Sparkles className="w-4.5 h-4.5 text-electric-blue animate-pulse" />
            </p>
          </div>
          <div className="hidden md:flex gap-3">
            <div className="glass-panel flex items-center gap-3 px-4 py-2 rounded-xl bg-surface-container/60 border border-border-glass">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
              <span className="font-label-mono text-[10px] uppercase tracking-wider font-semibold">Live Market Sync</span>
            </div>
          </div>
        </div>
      </header>

      {/* Bento Grid */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Application Pipeline (Left Large Block) */}
        <section className="md:col-span-8 glass-card rounded-[32px] p-6 relative overflow-hidden flex flex-col justify-between border border-border-glass bg-surface-container/20">
          <div className="relative z-10 w-full">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="font-headline-md text-lg text-white font-bold mb-1">Application Pipeline</h3>
                <p className="text-xs text-on-surface-variant font-semibold">Tracking your progress through the season</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[9px] font-label-mono font-bold uppercase tracking-wider text-on-surface-variant">LAST 30 DAYS</span>
            </div>
            
            <div className="h-56 w-full mt-4 flex items-end">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.02)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#c2c6d8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: "#c2c6d8" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "#171c41",
                      border: "1px solid rgba(255,255,255,0.08)",
                      borderRadius: "12px",
                      fontSize: "11px",
                      color: "#dfe0ff"
                    }}
                  />
                  <Bar dataKey="count" fill="#006eff" radius={[6, 6, 0, 0]}>
                    {categoryData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={index === categoryData.length - 1 ? "#006eff" : "rgba(0, 110, 255, 0.4)"}
                        className="transition-all duration-300 hover:fill-[#006eff]"
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="absolute bottom-0 right-0 w-64 h-64 bg-electric-blue/5 rounded-full blur-[100px] pointer-events-none"></div>
        </section>

        {/* Skill Gap Analysis (Right Block) */}
        <section className="md:col-span-4 rounded-[32px] p-6 relative overflow-hidden bg-gradient-to-br from-tertiary-container/60 to-[#0B0B0C]/80 border border-border-glass flex flex-col justify-between">
          <div className="relative z-10 h-full flex flex-col">
            <Zap className="text-soft-violet w-7 h-7 mb-4 fill-current" />
            <h3 className="font-headline-md text-lg text-white font-bold mb-4">Skill Gap Analysis</h3>
            
            <div className="space-y-3 flex-1">
              <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                <p className="text-[9px] font-label-mono text-soft-violet mb-1.5 uppercase tracking-wider font-bold">Recommended Learn</p>
                <p className="text-xs font-bold text-white mb-0.5">Distributed Systems</p>
                <p className="text-[10px] text-on-surface-variant font-semibold">Matches 80% of top HFT internships</p>
              </div>
              <div className="p-4 bg-white/5 rounded-xl border border-white/5">
                <p className="text-[9px] font-label-mono text-soft-violet mb-1.5 uppercase tracking-wider font-bold">Trending Role</p>
                <p className="text-xs font-bold text-white mb-0.5">Quant Developer</p>
                <p className="text-[10px] text-on-surface-variant font-semibold">Salaries increasing by 15% YoY</p>
              </div>
            </div>
            
            <button className="w-full py-2.5 mt-5 border border-soft-violet/30 hover:bg-soft-violet/10 text-soft-violet rounded-xl font-label-mono text-[10px] font-bold transition-all uppercase tracking-widest active:scale-[0.98]">
              Generate Roadmap
            </button>
          </div>
        </section>

      </div>

      {/* Top Radar Matches (Job List Section) */}
      <section className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6 border-b border-border-glass pb-4">
          <h3 className="font-headline-md text-lg text-white font-bold">Top Radar Matches</h3>
          <Link href="/internships" className="text-electric-blue hover:text-white transition-colors text-xs font-bold font-label-mono uppercase tracking-wider flex items-center gap-1">
            View All <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {latest?.slice(0, 3).map((job) => (
            <InternshipCard key={getInternshipId(job)} internship={job} />
          )) || (
            [...Array(3)].map((_, i) => (
              <div key={i} className="h-60 bg-surface-container/30 border border-border-glass rounded-2xl animate-pulse glass-panel" />
            ))
          )}
        </div>
      </section>

      {/* Recent Status & Radar Network Row */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Recent Status Panel */}
        <section className="glass-panel rounded-[24px] p-6 border border-border-glass">
          <h3 className="font-headline-md text-base text-white mb-4 font-bold flex items-center gap-2 border-b border-white/5 pb-2.5">
            <CheckCircle2 className="w-4 h-4 text-electric-blue" />
            <span>Recent Status</span>
          </h3>
          <div className="space-y-3">
            {RECENT_STATUSES.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
                <div>
                  <h4 className="text-xs font-bold text-white">{item.company}</h4>
                  <p className="text-[10px] text-on-surface-variant font-medium mt-0.5">{item.date}</p>
                </div>
                <span className={cn("text-[9px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider border", item.color)}>
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Radar Network Panel */}
        <section className="glass-panel rounded-[24px] p-6 border border-border-glass flex flex-col justify-between">
          <div>
            <h3 className="font-headline-md text-base text-white mb-4 font-bold flex items-center gap-2 border-b border-white/5 pb-2.5">
              <Users className="w-4 h-4 text-soft-violet" />
              <span>Radar Network</span>
            </h3>
            <div className="space-y-4">
              {NETWORK_PEERS.map((peer, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-electric-blue to-soft-violet flex items-center justify-center font-bold text-white uppercase text-xs">
                        {peer.name[0]}
                      </div>
                      <span className={cn(
                        "absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-surface-container",
                        peer.status === "online" ? "bg-emerald-500" : "bg-gray-500"
                      )} />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">{peer.name}</h4>
                      <p className="text-[9px] text-on-surface-variant mt-0.5 font-medium">{peer.role}</p>
                    </div>
                  </div>
                  <MessageSquare className="w-4 h-4 text-on-surface-variant hover:text-white cursor-pointer transition-colors" />
                </div>
              ))}
            </div>
          </div>
          
          <div className="mt-6 pt-4 border-t border-white/5 text-center">
            <p className="text-[11px] text-on-surface-variant font-semibold italic">
              &quot;3 peers just secured interviews at Citadel!&quot;
            </p>
          </div>
        </section>

      </div>
    </div>
  );
}
