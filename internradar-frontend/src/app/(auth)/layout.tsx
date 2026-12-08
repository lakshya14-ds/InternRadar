import Link from "next/link";
import { MotionConfig } from "framer-motion";
import { Providers } from "@/components/providers";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas p-4">
      <Link href="/" className="mb-8 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-line bg-raised">
          <img src="/logo.png" alt="InternRadar logo" className="h-full w-full object-cover" />
        </div>
        <span className="text-lg font-bold text-ink">InternRadar</span>
      </Link>
      <MotionConfig reducedMotion="user">
        <Providers>{children}</Providers>
      </MotionConfig>
    </div>
  );
}
