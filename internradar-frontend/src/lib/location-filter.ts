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

export function locationParts(value: string) {
  const clean = value.replace(/\s*\(HQ\)(?=\s*(,|$))/gi, "").trim();
  const parts = clean.split(",").map((part) => part.trim().replace(/\s+/g, " ")).filter(Boolean);
  const [city, region, country] = parts;
  const state = region && states.get(region.toLowerCase());
  if (city && state && (parts.length === 2 ||
      (parts.length === 3 && /^(us|usa|united states(?: of america)?)$/i.test(country)))) {
    return { label: `${city}, ${state.code}`, alias: `${city}, ${state.name}` };
  }
  return { label: parts.join(", "), alias: clean };
}

export function locationSearchText(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
