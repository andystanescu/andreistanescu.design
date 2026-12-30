import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { comparisonPeriods, countChangePercent, rateChangePoints } from "../src/lib/comparisonRules.ts";
import { readEngagementOverview, overviewShare } from "../src/lib/engagementOverview.ts";

function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE engagement_sessions(session_id TEXT, actor_class TEXT, engagement_level TEXT, started_at TEXT);
  CREATE TABLE engagement_events(session_id TEXT, event_type TEXT, detail TEXT);
  CREATE TABLE submissions(blocked INTEGER, created_at TEXT);`);
  return db;
}

test("overview separates likely-human sessions, events and accepted enquiries", () => {
  const db = fixture();
  const session = db.prepare("INSERT INTO engagement_sessions VALUES (?, ?, ?, ?)");
  session.run("human", "likely_human", "engaged", "2026-11-12 12:00:00");
  session.run("deep", "likely_human", "deep", "2026-11-11 12:00:00");
  session.run("uncertain", "uncertain", "deep", "2026-11-11 12:00:00");
  session.run("bot", "verified_bot", "engaged", "2026-11-11 12:00:00");
  session.run("old", "likely_human", "engaged", "2026-10-01 00:00:00");
  db.exec("INSERT INTO engagement_events(session_id,event_type) VALUES ('human', 'page_view'), ('human', 'page_view'), ('uncertain', 'page_view'), ('bot', 'page_view'); INSERT INTO engagement_events VALUES ('human','action','contact_submission'),('bot','action','contact_submission'); INSERT INTO submissions VALUES (0, '2026-11-12 12:00:00'), (1, '2026-11-12 12:00:00'), (0, '2026-10-01 00:00:00')");
  const now = new Date("2026-11-14T12:00:00Z");
  const report = readEngagementOverview(db, "7d", now, "likely_human");
  assert.deepEqual(readEngagementOverview(db, "7d", now).current, { sessions: 3, engaged: 3, deep: 2, pageViews: 3, enquiries: 1 });
  assert.equal(readEngagementOverview(db, "7d", now, "uncertain").current.enquiries, 0);
  assert.deepEqual(report.current, { sessions: 2, engaged: 2, deep: 1, pageViews: 2, enquiries: 1 });
  assert.equal(report.comparisonAvailable, false);
  assert.equal(overviewShare(1, 2), null);
  assert.equal(overviewShare(5, 20), 25);
  db.close();
});

test("comparison requires a sufficiently large sample in both windows and earlier tracking", () => {
  const db = fixture();
  const session = db.prepare("INSERT INTO engagement_sessions VALUES (?, ?, ?, ?)");
  session.run("earliest", "uncertain", "visited", "2026-10-01 00:00:00");
  for (let i = 0; i < 20; i++) {
    session.run(`current${i}`, "likely_human", "engaged", `2026-11-${String(8 + i % 7).padStart(2,"0")} 00:00:00`);
    session.run(`previous${i}`, "likely_human", "engaged", `2026-11-0${1 + i % 7} 00:00:00`);
  }
  const report = readEngagementOverview(db, "7d", new Date("2026-11-14T12:00:00Z"));
  assert.equal(report.comparisonAvailable, true);
  assert.equal(report.previous.sessions, 20);
  assert.equal(readEngagementOverview(db, "all", new Date("2026-11-14T12:00:00Z")).comparisonAvailable, false);
  db.close();
});

test("missing engagement tracking does not invent a session history", () => {
  const db = fixture();
  db.exec("INSERT INTO submissions VALUES (0, '2026-11-12 12:00:00')");
  const report = readEngagementOverview(db, "30d", new Date("2026-11-14T12:00:00Z"));
  assert.equal(report.trackingStart, null);
  assert.equal(report.current.sessions, 0);
  assert.equal(report.current.enquiries, 0);
  assert.equal(report.comparisonAvailable, false);
  db.close();
});

test("rolling UTC windows share one boundary, including across daylight saving changes", () => {
  const now = new Date("2026-11-01T12:00:00.789Z");
  for (const days of [7, 30, 90]) {
    const { current, previous } = comparisonPeriods(days + "d", now);
    assert.equal(current.end, Date.parse("2026-11-01T12:00:00Z"));
    assert.equal(current.end - current.start, days * 86400000);
    assert.equal(previous.end, current.start);
    assert.equal(previous.end - previous.start, days * 86400000);
  }
  assert.equal(comparisonPeriods("all", now).previous, null);
});

test("boundaries are counted once and future sessions never enter a report", t => {
  const db = fixture();
  t.after(() => db.close());
  const now = new Date("2026-11-15T00:00:00Z");
  for (const date of ["2026-10-31 23:59:59","2026-11-01 00:00:00","2026-11-07 23:59:59",
    "2026-11-08 00:00:00","2026-11-15 00:00:00","2026-11-15 00:00:01"]) {
    db.prepare("INSERT INTO engagement_sessions VALUES (?, 'likely_human', 'visited', ?)").run(date,date);
  }
  const report = readEngagementOverview(db, "7d", now);
  assert.equal(report.previous.sessions, 2);
  assert.equal(report.current.sessions, 2);
  assert.equal(report.comparisonReason, "small_sample");
  const all = readEngagementOverview(db, "all", now);
  assert.equal(all.current.sessions, 5);
  assert.equal(all.comparisonReason, "all_time");
});

test("coverage excludes bots, allows quiet segments and blocks incompatible rules", t => {
  const db = fixture();
  t.after(() => db.close());
  db.exec("ALTER TABLE engagement_sessions ADD COLUMN measurement_version INTEGER DEFAULT 2");
  const insert = db.prepare("INSERT INTO engagement_sessions VALUES (?, ?, 'visited', datetime('2026-11-01', ?), ?)");
  const read = () => readEngagementOverview(db, "7d", new Date("2026-11-15T00:00:00Z"), "likely_human");
  for (let i = 0; i < 20; i++) {
    insert.run("p"+i, "likely_human", "+1 day", 2);
    insert.run("c"+i, "likely_human", "+8 days", 2);
  }
  insert.run("bot", "verified_bot", "-2 days", 2);
  assert.equal(read().comparisonReason, "insufficient_history");
  for (let i = 0; i < 13; i++) insert.run("other"+i, "uncertain", "+"+i+" days", 1);
  insert.run("automated", "likely_bot", "+13 days", 2);
  assert.equal(read().unverifiedDays, 1);
  assert.equal(read().comparisonReason, "unverified_coverage");
  insert.run("last", "uncertain", "+13 days", 2);
  assert.equal(read().comparisonAvailable, true);
  db.exec("DELETE FROM engagement_sessions WHERE session_id='p0'");
  assert.equal(read().comparisonReason, "small_sample");
  insert.run("legacy", "likely_human", "+1 day", 1);
  assert.equal(read().comparisonReason, "measurement_change");
});

test("count changes use relative percentages and rates use percentage points", () => {
  assert.equal(countChangePercent(true, 30, 20), 50);
  assert.equal(countChangePercent(true, 20, 40), -50);
  assert.equal(countChangePercent(true, 19, 20), null);
  assert.equal(countChangePercent(true, 20, 0), null);
  assert.equal(countChangePercent(false, 40, 20), null);
  const sample = (numerator, denominator = 20) => ({ numerator, denominator });
  assert.equal(rateChangePoints(true, sample(5), sample(0)), 25);
  assert.equal(rateChangePoints(true, sample(5), sample(5, 19)), null);
  assert.equal(rateChangePoints(false, sample(5), sample(1)), null);
});
