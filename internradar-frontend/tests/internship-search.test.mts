import assert from "node:assert/strict";
import test from "node:test";
import { searchWithout } from "../src/lib/internship-search.ts";
import { buildLocationIndex, locationParts, splitListingLocations } from "../src/lib/location-filter.ts";

test("Bengaluru unifies employer spellings, region, work mode, and neighborhood variants", () => {
  for (const location of [
    "Bangalore",
    "Bangalore, Karnataka",
    "Bengaluru",
    "Bengaluru, Karnataka, India",
    "Bengaluru, Onsite",
    "Koramangala, Bangalore, Karnataka, India",
    "Bengaluru (On-site)",
  ]) {
    const { label, aliases } = locationParts(location);
    assert.equal(label, "Bengaluru");
    assert.ok(aliases.some((alias) => alias.includes("Bangalore")));
    assert.ok(aliases.some((alias) => alias.includes("Bengaluru")));
  }
});

test("city matching keeps other places distinct", () => {
  assert.equal(locationParts("Bengaluru Rural, Karnataka").label, "Bengaluru Rural, Karnataka");
  assert.equal(locationParts("Mysuru, Karnataka").key, locationParts("Mysore").key);
  assert.notEqual(locationParts("Mysuru, Karnataka").key, locationParts("Bengaluru").key);
  assert.equal(locationParts("New York (HQ), New York, USA").label, "New York, NY");
  assert.equal(locationParts("Buffalo, New York, USA").label, "Buffalo, NY");
  assert.notEqual(locationParts("Hyderabad, Sindh").key, locationParts("Hyderabad, Telangana").key);
  assert.notEqual(locationParts("Washington").key, locationParts("Washington, D.C.").key);
});

test("alternate city spellings share one searchable option", () => {
  const groups = [
    ["Gurugram", "Gurgaon", "Gurugram, Haryana, IN"],
    ["Delhi", "New Delhi, India", "New Delhi, NCT of Delhi"],
    ["Mumbai", "Bombay, Maharashtra"],
    ["San Francisco, CA", "SF", "San Francisco, California, United States", "San Francisco (CA)"],
    ["New York, NY", "NYC", "New York, New York (HQ)"],
    ["London, UK", "London", "London, England, United Kingdom"],
  ];
  for (const [label, ...spellings] of groups) {
    const variants = [label, ...spellings].map((spelling) => locationParts(spelling));
    const index = buildLocationIndex(variants);
    assert.deepEqual(index.options.map((option) => option.label), [label]);
    for (const spelling of spellings) {
      assert.equal(index.resolve(locationParts(spelling))?.label, label);
      assert.ok(index.options[0].aliases.includes(spelling));
    }
  }
  const gurugram = buildLocationIndex([locationParts("Gurugram, Haryana")]);
  assert.ok(gurugram.options[0].aliases.includes("Gurgaon, Haryana"));
});

test("specific locations absorb unambiguous shorthand and preserve different regions", () => {
  const variants = [
    "Austin", "AUSTIN, Texas (Hybrid)", "Austin, TX, USA",
    "Cambridge, MA", "Cambridge, United Kingdom",
    "Paris, Texas", "Paris, France",
  ].map((place) => locationParts(place));
  const index = buildLocationIndex(variants);
  assert.deepEqual(index.options.map(({ label }) => label), [
    "AUSTIN, TX", "Cambridge, MA", "Cambridge, United Kingdom", "Paris, France", "Paris, TX",
  ]);
  assert.equal(index.resolve(locationParts("Austin"))?.key, locationParts("Austin, Texas").key);
  assert.equal(index.resolve(locationParts("Cambridge")), undefined);
  assert.notEqual(index.resolve(locationParts("Paris, Texas"))?.key, index.resolve(locationParts("Paris, France"))?.key);
});

test("a listing in multiple cities belongs to each city once", () => {
  const raw = "SF/New York, NY; New York City • Gurgaon, Haryana | Noida, Uttar Pradesh";
  const locations = splitListingLocations(raw).map((place) => locationParts(place));
  const index = buildLocationIndex(locations);
  const cities = new Set(locations.map((place) => index.resolve(place)?.label));
  assert.deepEqual([...cities], ["San Francisco, CA", "New York, NY", "Gurugram", "Noida"]);
  assert.deepEqual(splitListingLocations("Mumbai, Delhi"), ["Mumbai", "Delhi"]);
  assert.deepEqual(splitListingLocations("Gurugram, Haryana"), ["Gurugram, Haryana"]);
});

test("removing one criterion keeps the remaining search parameters", () => {
  const params = { q: "engineer", location: "Bengaluru", mode: "On-site", india: "1" };
  assert.equal(searchWithout(params, "q"), "/internships?location=Bengaluru&mode=On-site&india=1");
  assert.equal(searchWithout(params, "india"), "/internships?q=engineer&location=Bengaluru&mode=On-site");
});

test("removing the last criterion returns the plain results path", () => {
  assert.equal(searchWithout({ q: "engineer" }, "q"), "/internships");
  assert.equal(searchWithout({}, "q"), "/internships");
});

test("blank and multi-valued parameters never leak into chip links", () => {
  assert.equal(searchWithout({ q: "  ", mode: "Remote" }, "q"), "/internships?mode=Remote");
  assert.equal(
    searchWithout({ q: ["a", "b"], mode: "Remote" }, "mode"),
    "/internships"
  );
});
