"use client";

import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { Bell, LogOut, User, Menu, Moon, Sun } from "lucide-react";
import { useAppStore } from "@/store/useStore";
import { useState } from "react";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { LiquidGlassBar } from "@/components/layout/LiquidGlassBar";
import { motion, AnimatePresence } from "framer-motion";

export function Header() {
  const { data: session } = useSession();
  const { theme, setTheme, setSidebarOpen, sidebarOpen } = useAppStore();
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <header className="glassbar fixed left-0 right-0 top-0 z-40 flex h-14 items-center justify-between border-b border-line px-4 md:px-6">
      <LiquidGlassBar />
      <div className="flex items-center gap-4">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="mr-1 rounded-lg p-1.5 text-mist transition-colors hover:bg-white/5 hover:text-ink lg:hidden"
          aria-label="Toggle Sidebar"
        >
          <Menu className="h-4 w-4" />
        </button>

        <Link href="/" className="group flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-line bg-raised">
            <img src="/logo.png" alt="InternRadar logo" className="h-full w-full object-cover" />
          </div>
          <span className="hidden text-sm font-bold tracking-wide text-ink sm:block">
            InternRadar
          </span>
        </Link>

        {/* Command Palette search trigger */}
        <CommandPalette />
      </div>

      <div className="flex items-center gap-3">
        {/* Alerts / Notifications link if logged in */}
        {session && (
          <Link
            href="/profile#alerts"
            aria-label="Email alerts"
            className="rounded-lg border border-line bg-raised p-1.5 text-mist transition-colors hover:text-ink"
          >
            <Bell className="h-4 w-4" />
          </Link>
        )}

        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="rounded-lg border border-line bg-raised p-1.5 text-mist transition-colors hover:text-ink"
          aria-label="Toggle Theme"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {session ? (
          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-lg border border-line bg-raised py-1 pl-1.5 pr-3 text-mist transition-colors hover:text-ink"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-action text-xs font-bold uppercase text-action-ink">
                {session.user?.name?.[0] || "U"}
              </div>
              <span className="hidden max-w-[80px] truncate text-xs font-semibold sm:block">
                {session.user?.name?.split(" ")[0]}
              </span>
            </button>

            <AnimatePresence>
              {userMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.15 }}
                    role="menu"
                    className="absolute right-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-xl border border-line bg-raised py-1.5 shadow-2xl"
                  >
                    <div className="border-b border-line px-3 py-2">
                      <p className="text-xs text-faint">Signed in as</p>
                      <p className="mt-0.5 truncate text-xs font-semibold text-ink">{session.user?.email}</p>
                    </div>
                    <Link
                      href="/profile"
                      role="menuitem"
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-mist transition-colors hover:bg-white/5 hover:text-ink"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <User className="h-3.5 w-3.5" /> Profile Settings
                    </Link>
                    <Link
                      href="/profile#alerts"
                      role="menuitem"
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-mist transition-colors hover:bg-white/5 hover:text-ink"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <Bell className="h-3.5 w-3.5" /> Email Alerts
                    </Link>
                    <div className="my-1.5 border-t border-line" />
                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        signOut({ callbackUrl: "/" });
                      }}
                      role="menuitem"
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs font-medium text-risk transition-colors hover:bg-white/5"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign Out
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <Link
            href="/login"
            className="rounded-lg bg-action px-4 py-2 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]"
          >
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
}
