export type SearchParams = Record<string, string | string[] | undefined>;

/** Shareable URL for the current internship search with one criterion removed. */
export function searchWithout(params: SearchParams, key: string): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (name === key || typeof value !== "string" || !value.trim()) continue;
    search.set(name, value.trim());
  }
  const query = search.toString();
  return query ? `/internships?${query}` : "/internships";
}
