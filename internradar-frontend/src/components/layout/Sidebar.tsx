"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  LayoutDashboard, Search, Bookmark, User, Settings,
  Briefcase, TrendingUp, Zap, Palette, BarChart2, Shield, Cloud, Megaphone, Sparkles, HelpCircle, LogOut
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/store/useStore";
import { motion } from "framer-motion";

const NAV = [
  { href: "/dashboard", label: "Command Center", icon: LayoutDashboard },
  { href: "/internships", label: "Radar Feed", icon: Search },
  { href: "/saved", label: "Applications", icon: Bookmark },
  { href: "/profile", label: "Profile Center", icon: User },
];

const CATEGORIES_NAV = [
  { href: "/dashboard/internships?category=Software+Engineering", label: "Software Engineering", icon: Zap },
  { href: "/dashboard/internships?category=AI", label: "AI & Deep Tech", icon: Sparkles },
  { href: "/dashboard/internships?category=Data+Science", label: "Data Science", icon: TrendingUp },
  { href: "/dashboard/internships?category=Machine+Learning", label: "Machine Learning", icon: Briefcase },
  { href: "/dashboard/internships?category=UI%2FUX", label: "UI/UX Design", icon: Palette },
  { href: "/dashboard/internships?category=Product", label: "Product Management", icon: Settings },
  { href: "/dashboard/internships?category=Data+Analytics", label: "Data Analytics", icon: BarChart2 },
  { href: "/dashboard/internships?category=Cybersecurity", label: "Cybersecurity", icon: Shield },
  { href: "/dashboard/internships?category=Cloud+%26+DevOps", label: "Cloud & DevOps", icon: Cloud },
  { href: "/dashboard/internships?category=Marketing", label: "Growth Marketing", icon: Megaphone },
];

export function Sidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { sidebarOpen } = useAppStore();
  const { data: session } = useSession();

  const currentCategory = searchParams.get("category");
  const name = session?.user?.name || "Guest Candidate";

  return (
    <aside
      className={cn(
        "fixed left-4 top-[4.5rem] bottom-4 z-30 flex flex-col rounded-2xl border bg-surface-container/60 backdrop-blur-2xl transition-all duration-300 overflow-hidden",
        sidebarOpen ? "w-64 border-border-glass opacity-100 shadow-2xl shadow-blue-950/5" : "w-0 border-transparent opacity-0 pointer-events-none"
      )}
    >
      {/* User Profile Card Header */}
      <div className="px-4 pt-5 mb-4">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
          <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-electric-blue flex items-center justify-center bg-gradient-to-tr from-electric-blue to-soft-violet text-white font-black text-sm uppercase shrink-0 shadow-lg">
            {name[0] || "G"}
          </div>
          <div className="min-w-0">
            <p className="font-label-mono text-[11px] font-bold text-on-surface truncate">{name}</p>
            <p className="font-label-mono text-[9px] text-electric-blue uppercase tracking-widest font-semibold mt-0.5">Elite Tier</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-2 px-3 space-y-6 hide-scrollbar">
        <div>
          <p className="text-[9px] font-bold text-muted-foreground/40 uppercase tracking-widest px-3 mb-2">Core Menu</p>
          <nav className="space-y-1 relative">
            {NAV.map((item) => {
              const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href) && !currentCategory);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all duration-200",
                    active
                      ? "text-electric-blue font-bold"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/[0.02]"
                  )}
                >
                  {active && (
                    <motion.div
                      layoutId="activeSidebarGlow"
                      className="absolute inset-0 bg-gradient-to-r from-electric-blue/10 to-transparent border-l-2 border-electric-blue rounded-xl"
                      transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    />
                  )}
                  <item.icon className={cn("w-4 h-4 shrink-0 relative z-10 transition-transform duration-200 group-hover:scale-110", active ? "text-electric-blue" : "text-muted-foreground group-hover:text-foreground")} />
                  <span className="truncate relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div>
          <p className="text-[9px] font-bold text-muted-foreground/40 uppercase tracking-widest px-3 mb-2">Verticals</p>
          <nav className="space-y-0.5">
            {CATEGORIES_NAV.map((item) => {
              const categoryParam = item.href.split("category=")[1];
              const active = pathname === "/dashboard/internships" && categoryParam && currentCategory === decodeURIComponent(categoryParam);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group relative flex items-center gap-3 px-3 py-2 rounded-xl text-[11px] font-semibold tracking-wide transition-all duration-150",
                    active
                      ? "text-electric-blue font-bold"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/[0.01]"
                  )}
                >
                  {active && (
                    <motion.div
                      layoutId="activeCategoryGlow"
                      className="absolute inset-0 bg-gradient-to-r from-electric-blue/5 to-transparent border-l border-electric-blue/60 rounded-xl"
                      transition={{ type: "spring", stiffness: 350, damping: 30 }}
                    />
                  )}
                  <item.icon className={cn("w-3.5 h-3.5 shrink-0 relative z-10 transition-transform duration-200 group-hover:scale-110", active ? "text-electric-blue" : "text-muted-foreground group-hover:text-foreground")} />
                  <span className="truncate relative z-10">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Upgrade Banner Container */}
      <div className="p-3 mx-3.5 rounded-2xl bg-[#006eff]/5 border border-electric-blue/20 mb-4 mt-auto">
        <p className="font-label-mono text-[9px] font-bold text-electric-blue mb-1 uppercase tracking-widest">PRO ACCESS</p>
        <p className="text-[10px] text-on-surface-variant mb-3 leading-relaxed">Get 3x more visibility with Priority Matching.</p>
        <button className="w-full py-2 bg-electric-blue hover:bg-blue-600 text-background rounded-lg font-label-mono text-[10px] font-bold shadow-md shadow-electric-blue/20 hover:shadow-electric-blue/40 transition-all duration-200 active:scale-[0.98]">
          Upgrade to Pro
        </button>
      </div>

      {/* Footer Settings & Logout */}
      <div className="px-4 pb-4 border-t border-border-glass pt-2 space-y-1">
        <Link href="/profile" className="flex items-center gap-3 text-on-surface-variant hover:text-on-surface transition-colors py-2 px-3 text-xs">
          <HelpCircle className="w-3.5 h-3.5" />
          <span className="font-label-mono text-[10px]">Help</span>
        </Link>
        {session && (
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex items-center gap-3 text-red-400/80 hover:text-red-400 transition-colors py-2 px-3 text-xs w-full text-left"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="font-label-mono text-[10px]">Logout</span>
          </button>
        )}
      </div>
    </aside>
  );
}
