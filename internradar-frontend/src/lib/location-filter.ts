const stateNames = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida",
  GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana",
  IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine",
  MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi",
  MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
  NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
  OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island",
  SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
const states = new Map(Object.entries(stateNames).flatMap(([code, name]) => [
  [code.toLowerCase(), { code, name }] as const,
  [name.toLowerCase(), { code, name }] as const,
]));

export function locationSearchText(value: string) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const countryNames = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
const countries = new Map<string, string>([
  ["united states", "US"], ["united states of america", "US"], ["usa", "US"], ["u s a", "US"], ["u s", "US"],
  ["united kingdom", "GB"], ["uk", "GB"], ["u k", "GB"], ["great britain", "GB"],
  ["india", "IN"], ["ind", "IN"], ["canada", "CA"], ["australia", "AU"], ["new zealand", "NZ"],
  ["france", "FR"], ["germany", "DE"], ["singapore", "SG"], ["japan", "JP"], ["ireland", "IE"],
  ["united arab emirates", "AE"], ["uae", "AE"], ["netherlands", "NL"],
]);

function countryCode(value: string) {
  const name = locationSearchText(value);
  if (countries.has(name)) return countries.get(name);
  const code = name.toUpperCase();
  return /^[A-Z]{2}$/.test(code) && countryNames.of(code) ? code : undefined;
}

interface CityAlias {
  label: string;
  country: string;
  region: string;
  spellings: readonly string[];
}

const indianCities = [
  ["Bengaluru", "Karnataka", "Bangalore"],
  ["Delhi", "Delhi", "New Delhi", "NCT of Delhi", "National Capital Territory of Delhi"],
  ["Gurugram", "Haryana", "Gurgaon"],
  ["Noida", "Uttar Pradesh"],
  ["Mumbai", "Maharashtra", "Bombay"],
  ["Chennai", "Tamil Nadu", "Madras"],
  ["Kolkata", "West Bengal", "Calcutta"],
  ["Hyderabad", "Telangana"],
  ["Pune", "Maharashtra", "Poona"],
  ["Mysuru", "Karnataka", "Mysore"],
  ["Kochi", "Kerala", "Cochin"],
  ["Thiruvananthapuram", "Kerala", "Trivandrum"],
  ["Vadodara", "Gujarat", "Baroda"],
  ["Visakhapatnam", "Andhra Pradesh", "Vizag"],
  ["Bhubaneswar", "Odisha", "Bhubaneshwar"],
  ["Ahmedabad", "Gujarat", "Ahmadabad"],
] as const;

const cityAliases: CityAlias[] = [
  ...indianCities.map(([label, region, ...aliases]) => ({ label, country: "IN", region, spellings: [label, ...aliases] })),
  { label: "San Francisco, CA", country: "US", region: "CA", spellings: ["San Francisco", "SF", "S.F."] },
  { label: "New York, NY", country: "US", region: "NY", spellings: ["New York", "New York City", "NYC"] },
  { label: "Washington, DC", country: "US", region: "DC", spellings: ["Washington", "Washington DC", "Washington D.C.", "District of Columbia"] },
  { label: "London, UK", country: "GB", region: "England", spellings: ["London"] },
];
const knownCities = new Map(cityAliases.flatMap((city) =>
  city.spellings.map((spelling) => [locationSearchText(spelling), city] as const),
));
const knownRegions = new Set(cityAliases.map((city) => locationSearchText(city.region)));

const workMode = /^(?:on[- ]?site|in[- ]?office|hybrid|remote)$/i;
const parentheticalQualifier = /\s*\((?:hq|on[- ]?site|in[- ]?office|hybrid|remote)\)/gi;

export function splitListingLocations(value: string): string[] {
  return value.split(/[;\n\r•|/]+/).map((place) => place.trim()).filter(Boolean).flatMap((place) => {
    const parts = place.split(",").map((part) => part.trim());
    return parts.length > 1 && parts.every((part) => knownCities.has(locationSearchText(part))) ? parts : [place];
  });
}

function normalizeRegion(value: string, country: string | undefined) {
  const text = locationSearchText(value);
  if (country === "US") return states.get(text)?.code.toLowerCase() ?? text.replaceAll(" ", "");
  return text;
}

interface LocationVariant {
  cityKey: string;
  key: string;
  qualifiers: string[];
  label: string;
  aliases: string[];
}

function variant(cityKey: string, qualifiers: string[], label: string, aliases: string[]): LocationVariant {
  const scope = Array.from(new Set(qualifiers)).sort();
  return { cityKey, key: [cityKey, ...scope].join("|"), qualifiers: scope, label, aliases };
}

export function locationParts(value: string, countryHint?: string | null): LocationVariant {
  const clean = value.replace(parentheticalQualifier, "")
    .replace(/\s*\(([^()]+)\)(?=\s*(?:,|$))/g, (original, area: string) => {
      const region = locationSearchText(area);
      return states.has(region) || knownRegions.has(region) || countryCode(area) ? ", " + area : original;
    })
    .replace(/\s+[-–—]\s+(?:hq|on[- ]?site|in[- ]?office|hybrid|remote)\s*$/i, "").trim();
  const parts = clean.split(",").map((part) => part.trim().replace(/\s+/g, " "))
    .filter((part, index) => part && (index === 0 || (!workMode.test(part) && !/^hq$/i.test(part))));
  const [name = "", ...rawQualifiers] = parts;
  const cityKey = locationSearchText(name);
  const hint = countryHint ? countryCode(countryHint) : undefined;
  if (cityKey === "remote") return variant(cityKey, [], "Remote", [value]);

  for (const [index, part] of parts.entries()) {
    const spelling = locationSearchText(part);
    const city = knownCities.get(spelling);
    if (!city || (hint && hint !== city.country)) continue;
    const details = parts.slice(index + 1);
    // A state in the second column of "Buffalo, New York" is not a city alias.
    if (index > 0 && (!details.length || states.has(spelling) || spelling === locationSearchText(city.region))) continue;
    // Bare Washington is ambiguous. A suffix or the full city name must identify DC.
    if (city.label === "Washington, DC" && spelling === "washington" &&
        !details.some((detail) => normalizeRegion(detail, "US") === "dc")) continue;
    if (!details.length && !hint && (spelling === "london" || spelling === "hyderabad")) continue;
    const region = normalizeRegion(city.region, city.country);
    const qualifiersMatch = details.every((detail) => (
      countryCode(detail) === city.country || normalizeRegion(detail, city.country) === region ||
      (city.label === "Delhi" && knownCities.get(locationSearchText(detail)) === city)
    ));
    if (qualifiersMatch) {
      const aliases = city.spellings.flatMap((spelling) => [
        spelling, [...parts.slice(0, index), spelling, ...details].join(", "),
      ]);
      return variant(locationSearchText(city.label.split(",")[0]), [region, `country:${city.country}`], city.label, [value, ...aliases]);
    }
  }

  const finalQualifier = rawQualifiers.at(-1);
  // In a US state pair, CA and IN are California and Indiana unless other evidence says otherwise.
  const possibleCountry = finalQualifier && countryCode(finalQualifier);
  const statePair = rawQualifiers.length === 1 && finalQualifier && states.has(locationSearchText(finalQualifier));
  const explicitCountry = statePair && hint !== possibleCountry ? undefined : possibleCountry || undefined;
  const areas = explicitCountry ? rawQualifiers.slice(0, -1) : rawQualifiers;
  const state = areas.length === 1 && states.get(locationSearchText(areas[0]));
  const country = explicitCountry ?? hint ?? (state ? "US" : undefined);
  const qualifiers = areas.map((area) => normalizeRegion(area, country));
  if (country) qualifiers.push(`country:${country}`);

  if (state && country === "US") {
    return variant(cityKey, qualifiers, `${name}, ${state.code}`, [value, `${name}, ${state.name}`]);
  }
  const countryLabel = country && countryNames.of(country);
  const showCountry = countryLabel && countryCode(name) !== country;
  const label = [name, ...areas, ...(showCountry ? [countryLabel] : [])].filter(Boolean).join(", ");
  return variant(cityKey, qualifiers, label, [value, clean]);
}

interface LocationOption {
  key: string;
  label: string;
  aliases: string[];
}

function includesQualifiers(candidate: LocationVariant, location: LocationVariant) {
  return location.qualifiers.every((qualifier) => candidate.qualifiers.includes(qualifier));
}

export function buildLocationIndex(locations: LocationVariant[]) {
  const cities = new Map<string, LocationVariant[]>();
  const options = new Map<string, LocationOption>();
  const resolved = new Map<string, LocationOption>();
  for (const location of locations) {
    if (!location.cityKey || location.cityKey === "remote") continue;
    const variants = cities.get(location.cityKey) ?? [];
    variants.push(location);
    cities.set(location.cityKey, variants);
  }

  for (const [city, variants] of cities) {
    const representatives: LocationVariant[] = [];
    // A shorter location joins a fuller location only when there is one compatible city.
    for (const location of variants.sort((a, b) => b.qualifiers.length - a.qualifiers.length)) {
      let option = resolved.get(location.key);
      if (!option) {
        const matches = representatives.filter((candidate) => includesQualifiers(candidate, location));
        if (matches.length === 1) {
          option = resolved.get(matches[0].key);
        }
        if (!option) {
          option = { key: location.key, label: location.label, aliases: [] };
          representatives.push(location);
          options.set(location.key, option);
        }
        resolved.set(location.key, option);
      }
      option.aliases.push(location.label, ...location.aliases);
    }
    cities.set(city, representatives);
  }

  return {
    options: [...options.values()].sort((a, b) => a.label.localeCompare(b.label))
      .map((option) => ({ ...option, aliases: [...new Set(option.aliases)] })),
    resolve(location: LocationVariant) {
      const exact = resolved.get(location.key);
      if (exact) return exact;
      const matches = cities.get(location.cityKey)?.filter((candidate) => includesQualifiers(candidate, location));
      return matches?.length === 1 ? options.get(matches[0].key) : undefined;
    },
  };
}
