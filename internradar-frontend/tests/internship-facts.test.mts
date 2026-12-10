import assert from "node:assert/strict";
import test from "node:test";
import { advertisedBatch, advertisedPay } from "../src/lib/internship-facts.ts";

test("batch summaries keep explicit graduation windows and qualifiers", () => {
  assert.equal(advertisedBatch("Eligible batches: 2026, 2027 and 2028"), "2026, 2027 and 2028");
  assert.equal(advertisedBatch("Currently pursuing a degree, graduating December 2027 or later"), "December 2027 or later");
  assert.equal(advertisedBatch("Expected graduation date between Winter 2027 and Spring 2028"), "between Winter 2027 and Spring 2028");
  assert.equal(advertisedBatch("Students in the class of 2027"), "2027");
  assert.equal(advertisedBatch("Apply by December 2027 for this summer internship."), null);
  assert.equal(advertisedBatch("Currently pursuing or recently completed a Bachelor's degree."), null);
  assert.equal(advertisedBatch("Students graduating in 2027 are not eligible."), null);
  assert.equal(advertisedBatch("Must not be graduating in 2027."), null);
});

test("pay summaries preserve stated amounts, ranges, and intervals", () => {
  assert.equal(advertisedPay(null, null), null);
  assert.equal(advertisedPay("💰 Base Stipend: ₹20,000 per month", null), "₹20,000 per month");
  assert.equal(advertisedPay(null, "5,000–5,000 INR (per-month-salary)"), "5,000 INR per month");
  assert.equal(advertisedPay("Offers housing stipend.", "Internship / $46 - $46 USD"), "$46 USD");
  assert.equal(advertisedPay(null, "130–30 USD"), "130–30 USD");
  assert.equal(advertisedPay(null, "20–20.50 USD (per-hour)"), "20–20.50 USD per hour");
});
