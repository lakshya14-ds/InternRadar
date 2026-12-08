import { AlertCircle, CheckCircle2, Clock, MinusCircle, XCircle } from "lucide-react";
import type { Round } from "@/lib/programs";

const icons = {
  open: CheckCircle2,
  upcoming: Clock,
  closed: XCircle,
  "dates-not-announced": MinusCircle,
  "needs-check": AlertCircle,
} as const;

const tones: Record<keyof typeof icons, string> = {
  open: "text-ok",
  upcoming: "text-mist",
  closed: "text-faint",
  "dates-not-announced": "text-faint",
  "needs-check": "text-deadline",
};

/** Round status as text plus a distinct icon, so meaning never relies on color alone. */
export function RoundStatus({ status, label }: { status: Round["status"] | "needs-check"; label: string }) {
  const Icon = icons[status];
  return (
    <span className={`inline-flex items-center gap-1.5 font-semibold ${tones[status]}`}>
      <Icon aria-hidden="true" className="h-4 w-4" />
      {label}
    </span>
  );
}
