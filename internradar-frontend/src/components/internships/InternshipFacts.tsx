import { Building2, GraduationCap, MapPin, Wallet } from "lucide-react";

interface InternshipFactsProps {
  company: string;
  location: string;
  workMode?: string | null;
  pay: string | null;
  batch: string | null;
}

const facts = [
  { key: "company", label: "Company", Icon: Building2, tone: "text-[#bcc9e9]", iconBackground: "bg-[#b6c5ea]/10" },
  { key: "location", label: "Location", Icon: MapPin, tone: "text-[#a3d6f7]", iconBackground: "bg-[#86c6ef]/10" },
  { key: "pay", label: "Pay", Icon: Wallet, tone: "text-[#a9e7ce]", iconBackground: "bg-[#8cdbbf]/10" },
  { key: "batch", label: "Batch", Icon: GraduationCap, tone: "text-[#d7c6f3]", iconBackground: "bg-[#c5adee]/10" },
] as const;

export function InternshipFacts(values: InternshipFactsProps) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10">
      {facts.map(({ key, label, Icon, tone, iconBackground }) => (
        <div key={key} className="relative min-w-0 bg-[#142031] py-2.5 pl-10 pr-2 sm:pl-12 sm:pr-3">
          <dt className={"text-xs font-medium leading-4 " + tone}>
            <span aria-hidden="true" className={"absolute left-2 top-2.5 grid size-6 place-items-center rounded-md sm:left-3 " + iconBackground}>
              <Icon strokeWidth={1.65} className="size-3.5" />
            </span>
            {label}
          </dt>
          <dd className={"mt-0.5 break-words text-sm leading-snug " + (values[key] ? "font-medium text-ink" : "text-mist")}>
            {values[key] ?? "Not specified"}
            {key === "location" && values.workMode && values.location !== values.workMode ? (
              <span className="block text-xs font-normal leading-4 text-mist">{values.workMode}</span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}
