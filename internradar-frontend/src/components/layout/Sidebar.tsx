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
import { LiquidGlassBar } from "@/components/layout/LiquidGlassBar";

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
        "glassbar fixed bottom-4 left-4 top-[4.5rem] z-30 flex flex-col overflow-hidden rounded-2xl border transition-opacity duration-200",
        sidebarOpen ? "w-64 border-line opacity-100" : "pointer-events-none w-0 border-transparent opacity-0"
      )}
    >
      <LiquidGlassBar frost={false} />
      {/* User Profile Card Header */}
      <div className="mb-4 px-4 pt-5">
        <div className="flex items-center gap-3 rounded-xl border border-line bg-raised p-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-action text-sm font-bold uppercase text-action-ink">
            {name[0] || "G"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-ink">{name}</p>
          </div>
        </div>
      </div>

      <div className="hide-scrollbar flex-1 space-y-6 overflow-y-auto px-3 py-2">
        <div>
          <p className="mb-2 px-3 text-xs font-semibold text-faint">Core menu</p>
          <nav className="relative space-y-1">
            {NAV.map((item) => {
              const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href) && !currentCategory);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg border border-transparent px-3 py-2.5 text-xs font-semibold transition-colors",
                    active
                      ? "border-line bg-raised text-action shadow-[inset_2px_0_0_0_#82B4FF]"
                      : "text-mist hover:bg-white/5 hover:text-ink"
                  )}
                >
                  <item.icon className={cn("relative z-10 h-4 w-4 shrink-0", active ? "text-action" : "text-faint group-hover:text-ink")} />
                  <span className="relative z-10 truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div>
          <p className="mb-2 px-3 text-xs font-semibold text-faint">Verticals</p>
          <nav className="space-y-0.5">
            {CATEGORIES_NAV.map((item) => {
              const categoryParam = item.href.split("category=")[1];
              const active = pathname === "/dashboard/internships" && categoryParam && currentCategory === decodeURIComponent(categoryParam);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg border border-transparent px-3 py-2 text-xs font-medium transition-colors",
                    active
                      ? "border-line bg-raised text-action shadow-[inset_2px_0_0_0_#82B4FF]"
                      : "text-mist hover:bg-white/5 hover:text-ink"
                  )}
                >
                  <item.icon className={cn("relative z-10 h-4 w-4 shrink-0", active ? "text-action" : "text-faint group-hover:text-ink")} />
                  <span className="relative z-10 truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Footer Settings & Logout */}
      <div className="space-y-1 border-t border-line px-4 pb-4 pt-2">
        <Link href="/profile" className="flex items-center gap-3 px-3 py-2 text-xs text-mist transition-colors hover:text-ink">
          <HelpCircle className="h-4 w-4" />
          <span>Help</span>
        </Link>
        {session && (
          <button
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex w-full items-center gap-3 px-3 py-2 text-left text-xs text-risk transition-colors hover:bg-white/5"
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        )}
      </div>
    </aside>
  );
}
