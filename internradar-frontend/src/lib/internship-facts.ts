const graduationDate = "(?:(?:January|February|March|April|May|June|July|August|September|October|November|December|Winter|Spring|Summer|Fall|Autumn)\\s+)?20\\d{2}\\b";
const graduationWindow = new RegExp(
  "^(?:(?:in|of)\\s+)?((?:(?:between|from|by|after|before)\\s+)?" +
    graduationDate + "(?:(?:\\s*[-–—,]\\s*|\\s+(?:and|or|to|through)\\s+)(?:(?:and|or)\\s+)?" +
    graduationDate + ")*(?:\\s+or\\s+(?:later|earlier))?)",
  "i",
);
const graduationTerms = /\b(?:(?:eligible\s+)?(?:batch(?:es)?|graduation years?)\s*[:–-]\s*|(?:graduating|graduation date|class of)(?:\s*:\s*|\s+))/gi;

export function advertisedBatch(evidence: string | null | undefined): string | null {
  if (!evidence) return null;
  for (const clause of evidence.replace(/\s+/g, " ").split(/[.!?;]\s+/)) {
    // Leave exclusions in the full eligibility text, where their meaning is clear.
    if (/\b(?:not|ineligible|except|excluding|excluded)\b/i.test(clause)) continue;
    for (const term of clause.matchAll(graduationTerms)) {
      const window = graduationWindow.exec(clause.slice(term.index + term[0].length))?.[1];
      if (window) return window;
    }
  }
  return null;
}

const payIntervals: Record<string, string> = {
  "per-hour": "per hour",
  "per-day": "per day",
  "per-week": "per week",
  "per-month-salary": "per month",
  "per-year-salary": "per year",
};

export function advertisedPay(stipend: string | null | undefined, compensation: string | null | undefined): string | null {
  const pay = compensation?.trim() || stipend?.trim();
  if (!pay) return null;
  return pay
    .replace(/^(?:💰\s*)?(?:base\s+)?stipend\s*[:–-]\s*/i, "")
    .replace(/^Internship\s+\/\s+/i, "")
    .replace(/(?<![\w.,$€£₹])([$€£₹]?\d[\d,.]*)\s*[-–]\s*\1(?![\w,.])/g, "$1")
    .replace(/\s*\((per-[a-z-]+)\)$/, (original, interval: string) => payIntervals[interval] ? " " + payIntervals[interval] : original) || null;
}
