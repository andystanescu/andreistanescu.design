import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCoreSchema } from "../src/lib/database/migrations/0001-create-core.ts";
import { addEnquiryQuality } from "../src/lib/database/migrations/0015-enquiry-quality.ts";
import { addEnquiryAttribution } from "../src/lib/database/migrations/0016-enquiry-attribution.ts";
import { classifyEnquiry, linkEnquiry } from "../src/lib/enquiryQuality.ts";
import { readIntentEnquiryRates } from "../src/lib/intentEnquiryRates.ts";

const now = new Date("2026-03-15T00:00:00Z");
const enquiry = "contact_submission";
const all = ["cv_served", "contact_cta", ["/contact", 10], ["/work/a", 60], ["/work/b", 60], "case_unlock"];

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  createCoreSchema(db);
  addEnquiryQuality(db);
  addEnquiryAttribution(db);
  const session = db.prepare(`INSERT INTO engagement_sessions(session_id, actor_class, measurement_version, started_at, last_seen_at)
    VALUES(?,?,?,datetime(?,?),datetime(?,?))`);
  const event = db.prepare(`INSERT INTO engagement_events(event_key,session_id,page_key,event_type,content_type,detail,value,created_at)
    VALUES(?,?,?,?,?,?,?,datetime(?,?))`);
  let index = 0;
  function visit(actions, start = "-1 day", last = start, actor = "likely_human", version = 2) {
    const id = String(++index);
    session.run(id, actor, version, now.toISOString(), start, now.toISOString(), last);
    for (const action of actions) {
      const [path, seconds] = Array.isArray(action) ? action : [action === enquiry ? "/contact" : action === "case_unlock" ? "/work/a" : "/about", 0];
      event.run(crypto.randomUUID(), id, path, seconds ? "attention" : "action",
        path.startsWith("/work/") ? "case_study" : "page", seconds ? "active_attention" : action, seconds, now.toISOString(), last);
    }
  }
  function seed() {
    visit([...all, enquiry], "-15 days");
    for (let i = 0; i < 120; i++) {
      const actions = i % 60 < 20 ? all : [];
      visit(i % 60 < 10 ? [...actions, enquiry] : actions, "-" + (1 + i % 7 + (i >= 60 ? 7 : 0)) + " days");
    }
  }
  const read = (audience = "combined", range = "7d") => readIntentEnquiryRates(db, range, audience, now).signals;
  const report = (audience = "combined", range = "7d") => readIntentEnquiryRates(db, range, audience, now);
  return { db, visit, seed, read, report };
}

test("only the exact first submission supplies the current session outcome", t => {
  const { db, visit, report } = fixture(t);
  visit(["cv_served", "case_unlock", enquiry, enquiry]);
  visit([enquiry], "-1 day", "-1 day", "uncertain");
  visit([enquiry]);
  const events = db.prepare("SELECT event_key FROM engagement_events ORDER BY id").all().map(e => e.event_key);
  const insert = db.prepare("INSERT INTO submissions(name,email,message,blocked) VALUES ('A','a@example.org','Test',?)");
  for (const blocked of [0,0,0,1]) insert.run(blocked);
  assert.equal(linkEnquiry(db, 1, events[0], "1"), false);
  assert.equal(linkEnquiry(db, 1, events[2], "2"), false);
  assert.equal(linkEnquiry(db, 1, events[2], "1"), true);
  assert.equal(linkEnquiry(db, 1, events[3], "1"), false);
  assert.equal(linkEnquiry(db, 2, events[2], "1"), false);
  assert.equal(linkEnquiry(db, 2, events[3], "1"), true);
  assert.equal(linkEnquiry(db, 3, events[4], "2"), true);
  assert.equal(linkEnquiry(db, 4, events[5], "3"), false);
  classifyEnquiry(db, 1, "qualified");
  classifyEnquiry(db, 2, "irrelevant");
  const { quality, any } = report();
  assert.deepEqual(quality.total, { qualified: 1, converted: 0, relevant: 0, irrelevant: 0, unreviewed: 1, unlinked: 1 });
  assert.equal(quality.any.qualified, 1);
  assert.equal(quality.none.unreviewed, 1);
  assert.equal(report("likely_human").quality.total.unreviewed, 0);
  assert.deepEqual(quality.signals.filter(s => s.counts.qualified).map(s => s.key), ["cv", "unlock"]);
  classifyEnquiry(db, 1, "converted");
  assert.equal(report().quality.total.converted, 1);
  db.exec("DELETE FROM submissions WHERE id=1");
  assert.equal(report().quality.total.unlinked, 2);
  assert.deepEqual(report().any, any);
});

test("exact combinations count distinct signals before the first enquiry, regardless of order", t => {
  const { visit, report } = fixture(t);
  visit(["case_unlock", "cv_served", "cv_served", enquiry, "contact_cta", ["/contact", 10]]);
  visit(["cv_served", "case_unlock"]);
  visit(["cv_served", "case_unlock", "contact_cta", ["/contact", 10], enquiry]);
  visit([enquiry, ...all]);
  visit(["case_unlock"]);
  visit(all, "-1 day", "-10 minutes");
  const { combinations, rankedCombinations } = report();
  assert.equal(combinations.length, 11);
  const pair = combinations.find(item => item.members.join() === "cv,unlock");
  assert.deepEqual(pair.current.signal, { sessions: 2, enquiries: 1, rate: null });
  assert.deepEqual(pair.current.reference, { sessions: 3, enquiries: 2, rate: null });
  assert.equal(combinations.reduce((n, item) => n + item.current.signal.sessions, 0), 3);
  assert.deepEqual(rankedCombinations, []);
});

test("only validated combinations rank, by the smaller repeated difference", t => {
  const { visit, report, db } = fixture(t);
  visit([...all, enquiry], "-15 days");
  for (const offset of [0, 7]) {
    for (let i = 0; i < 140; i++) {
      const actions = i < 20 ? ["case_unlock", "cv_served"] : i < 40 ? all : [];
      const converts = i < 20 ? i < (offset ? 11 : 20) : i < 35;
      visit(converts ? [...actions, enquiry] : actions, "-" + (1 + i % 7 + offset) + " days");
    }
  }
  const { rankedCombinations: ranked } = report();
  assert.deepEqual(ranked.map(item => item.members), [["cv","contact","work","unlock"], ["cv","unlock"]]);
  assert.ok(ranked[0].current.signal.rate < ranked[1].current.signal.rate);
  assert.equal(ranked[1].repeatedPoints, ranked[1].previousPoints);
  assert.deepEqual(report("combined", "all").rankedCombinations, []);
  // Missing work coverage invalidates even the pair that excludes work.
  db.exec("DELETE FROM engagement_events WHERE event_type='attention' AND content_type='case_study' AND created_at<='2026-03-01 00:00:00'");
  const partial = report();
  assert.equal(partial.signals.cv.previous.metricCovered, true);
  assert.equal(partial.combinations.every(item => item.previous.signal.rate === null), true);
  assert.deepEqual(partial.rankedCombinations, []);
});

test("four overlapping signals have separate, disjoint comparisons and repeatable findings", t => {
  const { seed, read, visit } = fixture(t);
  seed();
  for (const item of Object.values(read())) {
    assert.deepEqual(item.current.signal, { sessions: 20, enquiries: 10, rate: 0.5 });
    assert.deepEqual(item.current.reference, { sessions: 40, enquiries: 0, rate: 0 });
    assert.deepEqual(item.previous, item.current);
    assert.equal(item.finding, "higher");
  }
  visit(["cv_served", "cv_served", enquiry, enquiry, "case_unlock"]);
  visit([enquiry, ...all]);
  const result = read();
  assert.equal(result.cv.current.signal.rate, 11 / 21);
  assert.equal(result.cv.current.reference.rate, 1 / 41);
  for (const key of ["unlock", "work", "contact"]) {
    assert.equal(result[key].current.signal.rate, 0.5);
    assert.equal(result[key].current.reference.rate, 2 / 42);
  }
});

test("completion, audience, eligibility, session start and same-second event order", t => {
  const { visit, read } = fixture(t);
  visit(["cv_served", enquiry], "-7 days", "-30 minutes");
  visit(["cv_served", enquiry], "-8 days", "-1 day");
  visit(["cv_served", enquiry], "-1 day", "-29 minutes");
  visit(["cv_served"], "-2 days", "-2 days", "automated");
  visit(["cv_served"], "-2 days", "-2 days", "uncertain");
  visit(["cv_served"], "-2 days", "-2 days", "likely_human", 1);
  visit(["contact_cta", ["/contact", 9], enquiry, ["/contact", 1]]);
  const cv = read().cv;
  assert.deepEqual(cv.current.signal, { sessions: 2, enquiries: 1, rate: null });
  assert.equal(cv.previous.signal.enquiries, 1);
  assert.equal(read("likely_human").cv.current.signal.sessions, 1);
  assert.equal(read("uncertain").cv.finding, "uncertain_only");
  assert.equal(read().contact.current.signal.sessions, 0);
  assert.equal(read("combined", "all").cv.finding, "all_time");
});

test("late signal coverage blocks only affected periods and unknown enquiries never become zero rates", t => {
  const { db, seed, read } = fixture(t);
  seed();
  db.exec("DELETE FROM engagement_events WHERE session_id='1' AND detail='case_unlock'");
  assert.equal(read().unlock.previous.signal.rate, 0.5);
  db.exec("DELETE FROM engagement_events WHERE created_at='2026-03-01 00:00:00' AND detail='case_unlock'");
  const result = read();
  assert.equal(result.unlock.previous.signal.rate, null);
  assert.equal(result.unlock.current.signal.rate, 0.5);
  assert.equal(result.unlock.finding, "unverified_coverage");
  assert.equal(result.work.finding, "higher");
  db.exec("DELETE FROM engagement_events WHERE detail='contact_submission'");
  for (const item of Object.values(read())) {
    assert.equal(item.current.signal.rate, null);
    assert.equal(item.current.reference.rate, null);
    assert.equal(item.finding, "unverified_coverage");
  }
});

test("site-wide gaps and measurement changes suppress rates despite sufficient volume", t => {
  const { db, seed, read, visit } = fixture(t);
  seed();
  visit([], "-1 day", "-1 day", "likely_human", 1);
  assert.equal(read().cv.finding, "measurement_change");
  assert.equal(read().cv.current.signal.rate, null);
  db.exec("DELETE FROM engagement_sessions WHERE measurement_version=1 OR started_at='2026-03-14 00:00:00'");
  assert.equal(read().work.finding, "unverified_coverage");
  assert.equal(read().work.current.reference.rate, null);
  assert.equal(read().work.previous.signal.rate, 0.5);
});
