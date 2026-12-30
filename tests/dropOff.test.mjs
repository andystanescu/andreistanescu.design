import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCoreSchema } from "../src/lib/database/migrations/0001-create-core.ts";
import { readConversionOpportunities } from "../src/lib/conversionOpportunities.ts";
import { readDropOff } from "../src/lib/dropOff.ts";

function fixture(t) {
  const now = new Date("2026-01-10T12:00:00Z");
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  createCoreSchema(db);
  const session = db.prepare(`INSERT INTO engagement_sessions(session_id,actor_class,measurement_version,started_at,last_seen_at)
    VALUES(?,?,?,datetime(?,?),datetime(?,?))`);
  const event = db.prepare(`INSERT INTO engagement_events(event_key,session_id,page_key,event_type,content_type,detail,value,created_at)
    VALUES(?,?,?,?,?,?,?,datetime(?,?))`);
  function visit(events, { actor = "likely_human", version = 2, start = "-1 hour", last = "-30 minutes" } = {}) {
    const id = crypto.randomUUID();
    session.run(id, actor, version, now.toISOString(), start, now.toISOString(), last);
    for (const [path, action, seconds = 0] of events) {
      event.run(crypto.randomUUID(), id, path, seconds ? "attention" : action ? "action" : "page_view",
        path.startsWith("/work/") ? "case_study" : "page", action ?? "", seconds, now.toISOString(), last);
    }
  }
  return { visit, opportunities: (range = "7d", audience = "combined") => readConversionOpportunities(db, range, audience, now), read: (audience = "combined") => readDropOff(db, "7d", audience, now) };
}

const cv = ["/about", "cv_served"];
const contact = ["/contact"];
const enquiry = ["/contact", "contact_submission"];
const unlock = ["/work/a", "case_unlock"];

test("last page and last signal are independent and each counts the session once", t => {
  const { visit, read } = fixture(t);
  visit([["/about"], cv, unlock, cv, contact, contact, ["/elsewhere", "contact_cta"]]);
  visit([unlock]);
  const result = read();
  assert.equal(result.highIntent.withoutEnquiry, 2);
  assert.equal(result.highIntentWithoutEnquiryReachingContact, 1);
  assert.deepEqual(result.lastPages, [{ pageKey: null, sessions: 1 }, { pageKey: "/contact", sessions: 1 }]);
  assert.deepEqual(result.lastSignals, [{ signal: "cv_served", sessions: 1 }, { signal: "case_unlock", sessions: 1 }]);
});

test("a Contact view is independent of qualification and enquiry order matters", t => {
  const { visit, read } = fixture(t);
  visit([contact, contact]);
  visit([["/", "contact_cta"]]);
  visit([contact, enquiry, cv]);
  visit([cv, contact, enquiry, enquiry]);
  visit([["/", "contact_cta"], contact, ["/contact", "active_attention", 10]]);
  visit([["/work/a", "active_attention", 60], ["/work/b", "active_attention", 60]]);
  const result = read();
  assert.deepEqual(result.contact, { active: 0, completed: 4, withEnquiry: 2, withoutEnquiry: 2, withoutEnquiryRate: null });
  assert.deepEqual(result.highIntent, { active: 0, completed: 3, withEnquiry: 1, withoutEnquiry: 2, withoutEnquiryRate: null });
  assert.deepEqual(result.lastSignals.map(row => row.signal), ["contact_considered", "work_compared"]);
});

test("only eligible sessions idle for at least 30 minutes enter completed totals", t => {
  const { visit, read } = fixture(t);
  const events = [contact, cv];
  visit(events, { last: "-1799 seconds" });
  visit(events, { actor: "uncertain" });
  visit(events, { actor: "bot" });
  visit(events, { version: 1 });
  visit(events, { start: "-8 days", last: "-8 days" });
  const result = read();
  assert.deepEqual(result.highIntent, { active: 1, completed: 1, withEnquiry: 0, withoutEnquiry: 1, withoutEnquiryRate: null });
  assert.deepEqual(result.contact, result.highIntent);
  assert.equal(read("likely_human").lastPages.length, 0);
  assert.equal(read("uncertain").contact.active, 0);
});

test("rates use completed sessions only and require 20 per group", t => {
  const { visit, read } = fixture(t);
  assert.equal(read().highIntent.withoutEnquiryRate, null);
  for (let i = 0; i < 19; i++) visit([contact, cv]);
  visit([contact, cv], { last: "-1 minute" });
  assert.equal(read().contact.withoutEnquiryRate, null);
  visit([cv, enquiry]);
  assert.equal(read().highIntent.withoutEnquiryRate, 19 / 20);
  assert.equal(read().contact.withoutEnquiryRate, null);
  visit([contact]);
  assert.equal(read().contact.withoutEnquiryRate, 1);
});

// Include starts exactly on the earlier and shared boundaries, and every UTC interval.
function periods(visit, previous, current, count = 20) {
  for (let i = 0; i < count; i++) {
    for (const [days, events] of [[14, previous], [7, current]]) {
      const start = "-" + (days - i % 7) + " days";
      visit(events, { start, last: start });
    }
  }
}

test("conversion opportunities match completed drop-off totals and retain overlap", t => {
  const { visit, read, opportunities } = fixture(t);
  periods(visit, [cv, contact, enquiry, enquiry], [cv, contact, contact, unlock]);
  visit([cv]);
  visit([contact]);
  visit([cv, contact], { last: "-1799 seconds" });
  visit([cv, contact], { actor: "likely_bot" });
  const [intent, page] = opportunities();
  assert.equal(intent.rule, "intentDropOff");
  assert.equal(page.rule, "contactDropOff");
  const report = read();
  for (const [item, group] of [[intent,report.highIntent],[page,report.contact]]) {
    assert.equal(item.current.completed, group.completed);
    assert.equal(item.current.withoutEnquiry, 21);
    assert.equal(item.current.highIntentAndContactWithoutEnquiry, 20);
    assert.equal(item.previous.completed, 20);
    assert.equal(item.previous.withoutEnquiry, 0);
    assert.equal(item.differencePoints, 100);
  }
  assert.deepEqual(opportunities("all"), []);
  assert.deepEqual(opportunities("7d","uncertain"), []);
});

test("a Contact visit needs no intent, and a click alone is not a visit", t => {
  const { visit, opportunities } = fixture(t);
  periods(visit, [contact, enquiry, unlock], [contact]);
  visit([["/", "contact_cta"]]);
  const results = opportunities();
  assert.deepEqual(results.map(item => item.rule), ["contactDropOff"]);
  assert.equal(results[0].current.completed, 20);
  assert.equal(results[0].current.highIntentAndContactWithoutEnquiry, 0);
});

test("later enquiries stay with the original session and active sessions cannot meet the minimum", t => {
  const { visit, opportunities } = fixture(t);
  periods(visit, [unlock, enquiry], [cv], 19);
  visit([cv, enquiry], {start:"-604801 seconds", last:"-6 days"});
  visit([cv], {last:"-1 minute"});
  assert.deepEqual(opportunities(), []);
  visit([cv]);
  const [item] = opportunities();
  assert.equal(item.rule, "intentDropOff");
  assert.equal(item.previous.completed, 20);
  assert.equal(item.previous.withoutEnquiry, 0);
  assert.equal(item.current.completed, 20);
  visit([cv], {version:1, actor:"uncertain"});
  assert.deepEqual(opportunities(), []);
  assert.equal(opportunities("7d","likely_human").length, 1);
});

test("equal or improving drop-off rates and gaps in tracking do not trigger suggestions", t => {
  const { visit, opportunities } = fixture(t);
  periods(visit, [contact, cv], [contact, cv]);
  assert.deepEqual(opportunities(), []);
  periods(visit, [contact, cv], [contact, cv, enquiry]);
  assert.deepEqual(opportunities(), []);
  const sparse = fixture(t);
  for (let i=0; i<30; i++) {
    sparse.visit([contact, enquiry], {start:"-14 days",last:"-14 days"});
    sparse.visit([contact]);
  }
  assert.deepEqual(sparse.opportunities(), []);
});
