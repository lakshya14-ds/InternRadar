import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatDistanceToNow, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function timeAgo(dateStr: string | null | undefined): string {
  if (!dateStr) return "Unknown date";
  try {
    return formatDistanceToNow(parseISO(dateStr), { addSuffix: true });
  } catch {
    return "Unknown date";
  }
}

export function getInternshipId(internship: { _id?: string; id?: string }): string {
  return internship._id || internship.id || "";
}

export function sourceLabel(source: string): string {
  const map: Record<string, string> = {
    greenhouse: "Greenhouse",
    lever: "Lever",
    ashby: "Ashby",
    workday: "Workday",
    smartrecruiters: "SmartRecruiters",
    yc: "YC Jobs",
    wellfound: "Wellfound",
    simplify: "Simplify",
    ripplematch: "RippleMatch",
    handshake: "Handshake",
    jsearch: "JSearch",
    internshala: "Internshala",
    manual: "Manual",
  };
  return map[source.toLowerCase()] || source;
}


