import assert from "node:assert/strict";
import test from "node:test";

const origin = process.env.INTERNRADAR_TEST_ORIGIN ?? "http://localhost:5000";

test("an unknown internship returns HTTP 404 with a valid snapshot", async () => {
  const feed = await fetch(new URL("/internships", origin));
  assert.equal(feed.status, 200);
  assert.doesNotMatch(await feed.text(), /Employer listings are temporarily unavailable/);

  const missingId = "f".repeat(32);
  const detail = await fetch(new URL(`/internships/${missingId}`, origin), { redirect: "manual" });
  assert.equal(detail.status, 404);
  await detail.body?.cancel();
});

test("active filter chips link to the same search minus one criterion", async () => {
  const page = await fetch(new URL("/internships?q=engineer&mode=On-site", origin));
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Remove “engineer” filter/);
  assert.match(html, /href="\/internships\?mode=On-site"/);
  assert.match(html, /Remove On-site filter/);
  assert.match(html, /href="\/internships\?q=engineer"/);
});

for (const [status, id] of [
  ["stale", process.env.INTERNRADAR_TEST_STALE_ID],
  ["closed", process.env.INTERNRADAR_TEST_CLOSED_ID],
] as const) {
  test(`${status} listings never redirect to an employer from a retained build`, { skip: !id }, async () => {
    const page = `/internships/${id}`;
    const apply = await fetch(new URL(`${page}/apply`, origin), { redirect: "manual" });
    assert.equal(apply.status, 307);
    assert.equal(apply.headers.get("location"), page);
    assert.equal(apply.headers.get("cache-control"), "no-store");
    const detail = await fetch(new URL(page, origin));
    const html = await detail.text();
    assert.match(html, status === "stale" ? /Application link needs a fresh check/ : /Applications closed/);
    assert.doesNotMatch(html, /Apply at employer/);
  });
}
