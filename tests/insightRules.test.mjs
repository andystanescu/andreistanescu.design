import test from "node:test";
import assert from "node:assert/strict";
import { evaluateInsight } from "../src/lib/insightRules.ts";

const context = { audience: "combined", range: "30d", comparisonAvailable: true, comparisonReason: null, metricCovered: true };
const sample = (successes, sessions = 100) => ({ successes, sessions });
const weak = { rule: "weakEngagement", subject: sample(10), reference: sample(80), peers: 2, medianPeerSessions: 50 };
const evaluate = (changes = {}, settings = {}) => evaluateInsight({ ...context, ...settings }, { ...weak, ...changes });

test("coverage and audience safeguards override even large differences", () => {
  for (const comparisonReason of ["small_sample","measurement_change","unverified_coverage","insufficient_history"]) {
    assert.deepEqual(evaluate({}, { comparisonReason }), { eligible: false, reason: comparisonReason });
  }
  for (const settings of [{range:"all"}, {audience:"uncertain"}, {metricCovered:false}, {comparisonAvailable:false}])
    assert.equal(evaluate({}, settings).eligible, false);
  assert.equal(evaluate({}, {audience:"likely_human"}).eligible, true);
});

test("reject malformed counts, weak evidence and overlapping intervals", () => {
  for (const subject of [sample(-1),sample(1.5),sample(101),sample(NaN),sample(1,Infinity)])
    assert.equal(evaluate({ subject }).reason, "invalid_sample");
  assert.equal(evaluate({ subject: sample(0,19) }).reason,"small_sample");
  assert.equal(evaluate({ reference: sample(30,39) }).reason,"small_sample");
  assert.equal(evaluate({ subject:sample(0,20), reference:sample(4,40) }).reason,"too_few_events");
  assert.equal(evaluate({ subject:sample(44), reference:sample(54) }).reason,"overlapping_intervals");
  assert.equal(evaluate({ subject:sample(0,1000), reference:sample(99,1000) }).reason,"small_difference");
  assert.equal(evaluate({ subject:sample(0,1000), reference:sample(100,1000) }).eligible,true);
});

test("reach and same-type peers constrain engagement findings", () => {
  assert.equal(evaluate({ peers:1 }).reason,"too_few_peers");
  assert.equal(evaluate({ medianPeerSessions:70 }).reason,"ordinary_reach");
  assert.equal(evaluate({ subject:sample(0,75) }).eligible,true);
  const strong = { rule:"underexposedContent", subject:sample(18,20), reference:sample(0,40), medianPeerSessions:40 };
  assert.equal(evaluate(strong).eligible,true);
  assert.equal(evaluate({...strong,medianPeerSessions:39}).reason,"ordinary_reach");
});

test("enquiry contributions must repeat against sufficient peers", () => {
  const pair = {subject:sample(15),reference:sample(0),peers:2};
  const enquiry = {rule:"enquiryContribution", ...pair};
  assert.equal(evaluate(enquiry).reason,"not_repeated");
  assert.equal(evaluate({...enquiry,previous:{...pair,peers:1}}).reason,"not_repeated");
  assert.equal(evaluate({...enquiry,previous:pair}).eligible,true);
});

test("drop-off needs completed sessions in both windows", () => {
  for (const rule of ["intentDropOff","contactDropOff"]) {
    const drop = {rule,subject:sample(20,20),reference:sample(0,20)};
    assert.equal(evaluate(drop).reason,"active_sessions_in_sample");
    assert.equal(evaluate({...drop,completedOnly:true}).differencePoints,100);
  }
});

test("source recommendations require a known, low-volume source", () => {
  const source = {rule:"valuableSource", subject:sample(16,20),reference:sample(5,80)};
  assert.equal(evaluate(source).reason,"unknown_source");
  assert.equal(evaluate({...source,knownSource:true}).eligible,true);
  assert.equal(evaluate({...source,knownSource:true,reference:sample(5,79)}).reason,"large_source");
});
