import assert from "node:assert/strict";
import test from "node:test";
import { searchWithout } from "../src/lib/internship-search.ts";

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
