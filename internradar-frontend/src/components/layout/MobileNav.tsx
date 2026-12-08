"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Search, Bookmark, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { LiquidGlassBar } from "@/components/layout/LiquidGlassBar";

const MOBILE_NAV = [
  { href: "/dashboard", label: "Command", icon: LayoutDashboard },
  { href: "/internships", label: "Radar", icon: Search },
  { href: "/saved", label: "Applied", icon: Bookmark },
  { href: "/profile", label: "Profile", icon: User },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <div className="fixed inset-x-4 bottom-5 z-40 lg:hidden">
      <div className="glassbar flex h-16 items-center justify-around rounded-2xl border border-line px-2">
        <LiquidGlassBar frost={false} />
        {MOBILE_NAV.map((item) => {
          const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-12 w-14 flex-col items-center justify-center rounded-xl border transition-colors",
                active ? "border-line bg-raised text-action" : "border-transparent text-mist"
              )}
            >
              <item.icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10 mt-1 text-[11px] font-semibold">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
