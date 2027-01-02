import test from "node:test";
import assert from "node:assert/strict";
import { validationRate, validateIntentEvidence } from "../src/lib/intentValidation.ts";

const scope = { range: "30d", audience: "likely_human", completedOnly: true,
  metricCovered: true, comparisonAvailable: true, comparisonReason: null };
const pair = (a, b, n = 20, m = 40) => ({
  signal: { sessions: n, enquiries: a }, reference: { sessions: m, enquiries: b },
});
const strong = pair(10, 0);
const check = current => validateIntentEvidence(scope, current, strong);

test("validation distinguishes a measured zero from unavailable or invalid evidence", () => {
  assert.equal(validationRate({ sessions: 19, enquiries: 1 }), null);
  assert.equal(validationRate({ sessions: 20, enquiries: 0 }), 0);
  for (const value of [-1, NaN, 1.5, 21, Infinity]) {
    assert.equal(check(pair(value, 1)), "invalid_sample");
  }
  assert.equal(check(pair(10, 0, 19)), "small_sample");
  assert.equal(check(pair(10, 0, 20, 39)), "small_sample");
  assert.equal(check(pair(9, 0)), "few_enquiries");
  assert.equal(check(strong), "higher");
});

test("validation requires a meaningful, separated and repeated difference in either direction", () => {
  assert.equal(check(pair(199, 0, 10000, 10000)), "small_difference");
  assert.equal(check(pair(200, 0, 10000, 10000)), "higher");
  assert.equal(check(pair(5, 5)), "overlapping_intervals");
  const lower = pair(0, 20);
  assert.equal(validateIntentEvidence(scope, lower, lower), "lower");
  for (const previous of [null, lower, pair(9, 0), pair(5, 5)]) {
    assert.equal(validateIntentEvidence(scope, strong, previous), "not_repeated");
  }
});

test("large differences cannot bypass audience, completion or coverage safeguards", () => {
  for (const [change, reason] of [
    [{ range: "all" }, "all_time"], [{ audience: "uncertain" }, "uncertain_only"],
    [{ completedOnly: false }, "active_sessions_in_sample"],
    [{ comparisonReason: "measurement_change" }, "measurement_change"],
    [{ comparisonReason: "insufficient_history" }, "insufficient_history"],
    [{ comparisonAvailable: false }, "unverified_coverage"],
    [{ metricCovered: false }, "unverified_coverage"],
    [{ audience: "combined" }, "higher"],
  ]) assert.equal(validateIntentEvidence({ ...scope, ...change }, strong, strong), reason);
});
