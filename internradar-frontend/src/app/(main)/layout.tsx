"use client";

import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";
import { useAppStore } from "@/store/useStore";
import { cn } from "@/lib/utils";
import { motion, MotionConfig } from "framer-motion";
import { usePathname } from "next/navigation";
import { Providers } from "@/components/providers";

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return <Providers><MainShell>{children}</MainShell></Providers>;
}

function MainShell({ children }: { children: React.ReactNode }) {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen overflow-x-hidden bg-canvas pb-20 text-ink lg:pb-0">
        <Header />
        <Sidebar />
        <main
          className={cn(
            "pt-14",
            sidebarOpen ? "lg:pl-64" : "lg:pl-0"
          )}
        >
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="mx-auto max-w-7xl p-4 md:p-6 lg:p-8"
          >
            {children}
          </motion.div>
        </main>
        <MobileNav />
      </div>
    </MotionConfig>
  );
}
