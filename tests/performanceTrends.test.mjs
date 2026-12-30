import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCoreSchema } from "../src/lib/database/migrations/0001-create-core.ts";
import { readPerformanceTrends } from "../src/lib/performanceTrends.ts";
import { readAcquisitionPerformance } from "../src/lib/acquisitionPerformance.ts";
import { readEngagementOverview } from "../src/lib/engagementOverview.ts";

import { readSegmentTrends } from "../src/lib/segmentTrends.ts";
import { createExtensionReporting } from "../src/lib/database/migrations/0011-extension-reporting.ts";

const now = new Date("2026-03-15T12:00:00.500Z");
const cv = "cv_served", form = "contact_submission", unlock = "case_unlock";
function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  createCoreSchema(db);
  const insert = db.prepare(`INSERT INTO engagement_sessions
    (session_id,started_at,actor_class,measurement_version,engagement_level) VALUES(?,datetime(?,?),?,?,?)`);
  const action = db.prepare(`INSERT INTO engagement_events
    (event_key,session_id,page_key,event_type,content_type,detail,created_at)
    VALUES(?,?,?,'action',?,?,datetime(?,?))`);
  function visit(offset, actions = [], level = "visited", actor = "likely_human", version = 2) {
    const id = crypto.randomUUID();
    insert.run(id, now.toISOString(), offset, actor, version, level);
    for (const item of actions) {
      const [name, time] = Array.isArray(item) ? item : [item, offset];
      action.run(crypto.randomUUID(), id, name === unlock ? "/work/a" : "/about",
        name === unlock ? "case_study" : "page", name, now.toISOString(), time);
    }
    return id;
  }
  return { db, visit, read: (range = "7d", audience = "combined") => readPerformanceTrends(db, range, audience, now) };
}

test("each trend agrees with the source report and changes use their own denominators", t => {
  const { visit, read, db } = fixture(t);
  for (let i = 0; i < 40; i++) {
    visit(`-${14 - i % 7} days`, i < 20 ? [cv, unlock, form] : [], i < 20 ? "engaged" : "visited");
    visit(`-${7 - i % 7} days`, i < 10 ? [cv, cv, unlock, form, form] : i < 20 ? [cv, unlock] : [], i < 30 ? "deep" : "visited");
  }
  const report = read();
  assert.equal(report.comparisonAvailable, true);
  assert.deepEqual(report.current, readAcquisitionPerformance(db,"7d","combined",now).totals);
  assert.equal(report.previous.sessions, readEngagementOverview(db,"7d",now).previous.sessions);
  assert.equal(report.changes.countPercent.sessions, 0);
  assert.equal(report.changes.countPercent.engaged, 50);
  assert.equal(report.changes.countPercent.deep, null);
  assert.equal(report.changes.countPercent.highIntent, 0);
  assert.equal(report.changes.countPercent.cvDownloads, 50);
  assert.equal(report.changes.countPercent.caseUnlocks, 0);
  assert.equal(report.changes.countPercent.enquiries, 0);
  assert.equal(report.changes.countPercent.converted, null);
  assert.deepEqual(report.changes.ratePoints, {
    engagementRate: 25, highIntentRate: 0, conversionRate: -25, enquiryRateAfterIntent: -50,
  });
  for (const key of ["current", "previous"]) {
    assert.equal(report.series[key].length, 7);
    for (const field of ["sessions","engaged","highIntent","enquiries","cvDownloads","caseUnlocks"]) {
      assert.equal(report.series[key].reduce((sum, point) => sum + point.values[field], 0), report[key][field]);
    }
  }
});

test("session boundaries, event cutoff, gaps and unknown tracking are preserved", t => {
  const { visit, read } = fixture(t);
  visit("-14 days");
  visit("-604801 seconds", [[cv, "-6 days"], [form, "-5 days"]]);
  visit("-7 days", [form, unlock]);
  visit("0 seconds", [[cv, "+1 second"]]);
  visit("+1 second", [form]);
  visit("-1 day", [unlock], "deep", "likely_bot");
  visit("-3 days", [], "deep", "uncertain");
  const r = read("7d","likely_human");
  assert.equal(r.previous.sessions, 2);
  assert.equal(r.previous.convertedAfterIntent, 1);
  assert.equal(r.current.sessions, 2);
  assert.equal(r.current.caseUnlocks, 1);
  assert.equal(r.current.highIntent, 0);
  assert.equal(r.series.current[0].values.converted, 1);
  assert.equal(r.series.current[1].values, null);
  assert.equal(r.series.current[6].values.cvDownloads, 0);
  assert.equal(r.changes.ratePoints.conversionRate, null);
});

test("missing days suppress deltas despite large samples, all time keeps monthly gaps", t => {
  const { visit, read } = fixture(t);
  assert.deepEqual(read("all").series.current, []);
  visit("-90 days");
  for (let i = 0; i < 20; i++) {
    visit("-9 days", [cv]);
    visit("-2 days", [cv]);
  }
  const r = read();
  assert.equal(r.comparisonReason, "unverified_coverage");
  assert.equal(r.current.highIntentRate, 1);
  assert.equal(r.changes.countPercent.sessions, null);
  assert.equal(r.changes.ratePoints.highIntentRate, null);
  const all = read("all");
  assert.equal(all.previous, null);
  assert.equal(all.changes, null);
  assert.equal(all.series.interval, "month");
  assert.deepEqual(all.series.current.map(p => p.values?.sessions ?? null), [1, null, null, 40]);
});

test("source aliases merge before calculating changes and channel samples are independent", t => {
  const { db, visit } = fixture(t);
  const setSource = db.prepare("UPDATE engagement_sessions SET source=? WHERE session_id=?");
  for (let i = 0; i < 30; i++) {
    setSource.run(i < 20 ? "google.com" : "Bing", visit(`-${14-i%7} days`, [cv]));
    setSource.run(i < 10 ? "Google" : "www.google.com", visit(`-${7-i%7} days`, [form]));
  }
  const r = readSegmentTrends(db,"7d","combined",now);
  assert.equal(r.channels.length, 1);
  assert.equal(r.channels[0].channel, "Search");
  assert.equal(r.channels[0].changes.countPercent.sessions, 0);
  assert.equal(r.channels[0].changes.ratePoints.conversionRate, 100);
  assert.equal(r.sources[0].source, "Google");
  assert.equal(r.sources[0].changes.countPercent.sessions, 50);
  assert.equal(r.sources[0].previous.cvDownloads, 20);
  assert.equal(r.sources[1].comparisonReason, "small_sample");
  assert.equal(r.sources[1].current.sessions, 0);
  assert.equal(r.sources[1].changes.countPercent.sessions, null);
  assert.ok(r.sources[1].series.current.every(p => p.values === null));
});

test("page trends credit views in order, preserve title changes and keep small segments separate", t => {
  const { db, visit } = fixture(t);
  createExtensionReporting(db);
  const page = db.prepare(`INSERT INTO engagement_pages
    (session_id,page_key,title,content_type,engagement_level,last_seen_at) VALUES(?,?,?,?,?,datetime(?,?))`);
  const event = db.prepare(`INSERT INTO engagement_events
    (event_key,session_id,page_key,event_type,content_type,detail,created_at) VALUES(?,?,?,?,?,?,datetime(?,?))`);
  for (let i = 0; i < 40; i++) {
    const recent = i >= 20;
    const offset = `-${(recent ? 7 : 14)-i%7} days`;
    const id = visit(offset);
    function record(key, type, detail = "") {
      event.run(crypto.randomUUID(),id,key,detail ? "action" : "page_view",type,detail,now.toISOString(),offset);
    }
    function view(key, type) {
      page.run(id,key,recent ? "New" : "Old",type,recent ? "deep" : "visited",now.toISOString(),offset);
      record(key,type);
    }
    view("/post","article");
    record("/post","article");
    if (i === 25) view("/service","service");
    view("/case","case_study");
    if (recent) {
      record("/case","case_study",unlock);
      record("/case","case_study",unlock);
      record("/about","page",cv);
      record("/contact","page",form);
    }
    view("/late","article");
  }
  const r = readSegmentTrends(db,"7d","combined",now);
  const find = key => r.content.find(row => row.pageKey === key);
  assert.equal(r.content.length,4);
  const article = find("/post");
  assert.equal(article.title,"New");
  assert.equal(article.current.sessions,20);
  assert.equal(article.current.intentAssisted,20);
  assert.equal(article.current.cvSessions,20);
  assert.equal(article.changes.ratePoints.intentContributionRate,100);
  assert.equal(article.changes.ratePoints.conversionRate,100);
  assert.equal(article.changes.ratePoints.engagementRate,100);
  assert.equal(article.series.current[0].values.engagementRate,null);
  assert.equal(find("/case").current.intentDirect,20);
  assert.equal(find("/case").current.caseUnlocks,40);
  assert.equal(find("/case").current.caseUnlockSessions,20);
  assert.equal(find("/late").current.conversionRate,0);
  assert.equal(find("/late").current.intentContributionRate,0);
  assert.equal(find("/service").comparisonReason,"small_sample");
  const all = readSegmentTrends(db,"all","combined",now);
  assert.equal(all.content[0].changes,null);
  assert.equal(all.content[0].series.interval,"month");
  assert.deepEqual(readSegmentTrends(db,"7d","uncertain",now).content,[]);
});
