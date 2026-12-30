import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCoreSchema } from "../src/lib/database/migrations/0001-create-core.ts";
import { createExtensionEngagementRules } from "../src/lib/database/migrations/0010-extension-engagement-rules.ts";
import { readConversionAttribution } from "../src/lib/conversionAttribution.ts";
import { readHighIntent } from "../src/lib/highIntent.ts";

const now = new Date("2026-01-10T12:00:00Z");
const cv = ["cv_served"];
const unlock = ["case_unlock", "/work/a"];
const enquiry = ["contact_submission", "/contact"];
const article = [["attention", "/insights/a", 60], ["depth", "/insights/a", 50]];
function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  createCoreSchema(db);
  createExtensionEngagementRules(db);
  const session = db.prepare("INSERT INTO engagement_sessions(session_id,actor_class,measurement_version,started_at,last_seen_at) VALUES(?,?,?,datetime(?,?),datetime(?,?))");
  const event = db.prepare("INSERT INTO engagement_events(event_key,session_id,page_key,event_type,content_type,detail,value,created_at) VALUES(?,?,?,?,?,?,?,datetime(?,?))");
  function visit(events, actor = "likely_human", version = 2, offset = "-1 hour") {
    const id = crypto.randomUUID();
    session.run(id, actor, version, now.toISOString(), offset, now.toISOString(), offset);
    for (const [name, path = "/about", value = 0, time = offset] of events) {
      const type = { work: "case_study", services: "service", insights: "article", contact: "contact" }[path.split("/")[1]] ?? "page";
      const kind = ["attention", "depth", "page_view"].includes(name) ? name : "action";
      event.run(crypto.randomUUID(), id, path, kind, type, name, value, now.toISOString(), time);
    }
  }
  return { db, visit, read: (audience = "combined") => readConversionAttribution(db, "7d", audience, now) };
}

test("enquiry paths partition converted sessions using only preceding evidence", t => {
  const { visit, read } = fixture(t);
  visit([["page_view"], ["attention", "/contact", 60], ["depth", "/contact", 90], enquiry, ...article, cv, enquiry]);
  visit([...article, ["attention", "/services/a", 45], ["depth", "/services/a", 60], enquiry]);
  visit([cv, enquiry, ...article]);
  visit([unlock, ...article, enquiry, enquiry]);
  visit([["attention", "/services/a", 45], ["depth", "/services/a", 59], enquiry]);
  visit([["attention", "/services/a", 45], ["depth", "/services/a", 60], enquiry]);
  const report = read();
  assert.deepEqual(report.paths, { direct: 2, contentOnly: 2, intentOnly: 1, contentAndIntent: 1 });
  assert.equal(report.overall.converted, 6);
  assert.equal(report.withIntent.converted, 2);
});

test("overlapping signals count once each and first and last credit reconcile with intent", t => {
  const { db, visit, read } = fixture(t);
  visit([cv, unlock, ["contact_cta"], ["attention", "/contact", 10],
    ["attention", "/work/a", 60], ["attention", "/work/b", 60], cv, enquiry, unlock]);
  visit([unlock, enquiry, cv]);
  visit([cv, cv]);
  const report = read();
  const intent = readHighIntent(db, "7d", "combined", now);
  assert.equal(report.withIntent.sessions, intent.highIntent);
  assert.equal(report.withIntent.converted, intent.convertedAfterIntent);
  assert.deepEqual(report.signals.map(s => [s.signal, s.sessions, s.converted, s.first, s.last]), [
    ["cv_served", 2, 1, 1, 1], ["contact_considered", 1, 1, 0, 0],
    ["work_compared", 1, 1, 0, 0], ["case_unlock", 2, 2, 1, 1],
  ]);
});

test("scope, missing tracking and per-signal rate thresholds", t => {
  const { visit, read } = fixture(t);
  assert.equal(read().overall.conversionRate, null);
  visit([cv, enquiry], "likely_bot");
  visit([cv, enquiry], "likely_human", 1);
  visit([cv, enquiry], "likely_human", 2, "-8 days");
  visit([cv, ["contact_submission", "/contact", 0, "+1 hour"]]);
  for (let i = 0; i < 18; i++) visit([cv]);
  visit([cv, enquiry], "uncertain");
  assert.equal(read("likely_human").signals[0].conversionRate, null);
  const report = read();
  assert.equal(report.excluded, 1);
  assert.equal(report.signals[0].conversionRate, 0.05);
  assert.equal(report.signals[1].conversionRate, null);
  assert.deepEqual(report.overall, { sessions: 20, converted: 1, conversionRate: 0.05 });
});

test("funnel separates first milestones, later reading and direct enquiries", t => {
  const { visit, read } = fixture(t);
  visit([...article, cv, unlock, enquiry, enquiry]);
  visit([article[0], cv, article[1], unlock, enquiry]);
  visit([unlock, enquiry, ...article]);
  visit([...article, enquiry, cv]);
  visit([enquiry, ...article, cv, enquiry]);
  visit([["page_view"]]);
  visit(article);
  visit([cv]);
  visit([...article, unlock]);
  const { funnel, paths } = read();
  assert.deepEqual(funnel.reached, { sessions: 9, engaged: 5, highIntent: 5, enquiries: 5 });
  assert.deepEqual(funnel.bypasses, { intentFirst: 3, direct: 1, enquiryAfterEngagement: 1 });
  assert.equal(funnel.engagedAfterIntent, 1);
  assert.deepEqual(paths, { direct: 1, contentOnly: 1, intentOnly: 1, contentAndIntent: 2 });
  const { sessions, engagement, highIntent } = funnel.steps;
  assert.deepEqual([sessions.advanced, sessions.skipped, sessions.dropped], [4, 4, 1]);
  assert.deepEqual([engagement.advanced, engagement.skipped, engagement.dropped], [2, 1, 1]);
  assert.deepEqual([highIntent.advanced, highIntent.skipped, highIntent.dropped], [3, 0, 2]);
  for (const step of Object.values(funnel.steps)) {
    assert.equal(step.entered, step.advanced + step.skipped + step.pending + step.dropped);
    assert.equal(step.progressionRate, null);
  }
  assert.equal(funnel.reached.enquiries, highIntent.advanced + engagement.skipped + funnel.bypasses.direct);
});

test("active sessions wait at their furthest step until 30 minutes of inactivity", t => {
  const { visit, read } = fixture(t);
  for (const events of [[], article, [cv]]) {
    visit(events, "uncertain", 2, "-1799 seconds");
    visit(events, "uncertain", 2, "-30 minutes");
  }
  visit([enquiry], "likely_human");
  visit([enquiry], "uncertain", 1);
  visit([enquiry], "uncertain", 2, "-8 days");
  const { funnel } = read("uncertain");
  assert.equal(funnel.reached.sessions, 6);
  assert.equal(funnel.reached.enquiries, 0);
  for (const step of Object.values(funnel.steps)) {
    assert.equal(step.pending, 1);
    assert.equal(step.dropped, 1);
    assert.equal(step.resolved, step.entered - 1);
  }
});

test("rates separate bypasses from drop-offs and use the resolved sample per step", t => {
  const { visit, read } = fixture(t);
  assert.equal(read().funnel.conversionRate, null);
  for (let i = 0; i < 10; i++) visit([...article, cv, enquiry]);
  for (let i = 0; i < 5; i++) visit([enquiry]);
  for (let i = 0; i < 4; i++) visit([]);
  visit([], "likely_human", 2, "-1 minute");
  assert.equal(read().funnel.steps.sessions.dropOffRate, null);
  visit([]);
  const { funnel, overall } = read();
  assert.equal(funnel.conversionRate, overall.conversionRate);
  assert.equal(funnel.conversionRate, 15 / 21);
  assert.equal(funnel.steps.sessions.progressionRate, 0.5);
  assert.equal(funnel.steps.sessions.skipRate, 0.25);
  assert.equal(funnel.steps.sessions.dropOffRate, 0.25);
  assert.equal(funnel.steps.highIntent.progressionRate, null);
});

test("timing stops at the first enquiry and counts repeat views separately from engaged pages", t => {
  const { visit, read } = fixture(t);
  const view = path => ["page_view", path];
  visit([view("/insights/a"), ...article, cv, view("/insights/a"), ...article,
    view("/services/a"), ["attention", "/services/a", 45], ["depth", "/services/a", 60],
    view("/contact"), ["attention", "/contact", 60], ["depth", "/contact", 90],
    ["contact_submission", "/contact", 0, "-50 minutes"],
    view("/about"), ["attention", "/about", 60], ["depth", "/about", 90],
    ["contact_submission", "/contact", 0, "-45 minutes"]]);
  visit([...article, cv]);
  const { timeToConversion: timing } = read();
  assert.deepEqual(timing.overall, {
    sessions: 1, timedSessions: 1, withRecordedAttention: 1, withPageViews: 1, withEngagedContent: 1,
    medianElapsedSeconds: 600, medianActiveSeconds: 225, medianPageViews: 4,
    medianDistinctPages: 3, medianEngagedPages: 2,
  });
  assert.deepEqual(timing.contentAndIntent, timing.overall);
  assert.deepEqual(timing.engagedContent, [
    { pageKey: "/insights/a", sessions: 1 }, { pageKey: "/services/a", sessions: 1 },
  ]);
});

test("timing medians include same-second direct forms, exclude unavailable elapsed times and respect scope", t => {
  const { visit, read } = fixture(t);
  assert.equal(read().timeToConversion.overall.medianElapsedSeconds, null);
  visit([enquiry]);
  visit([cv, ["contact_submission", "/contact", 0, "-59 minutes"]]);
  visit([...article, ["contact_submission", "/contact", 0, "-61 minutes"]]);
  visit([cv, ...article, ["contact_submission", "/contact", 0, "-57 minutes"]], "uncertain");
  visit([enquiry], "likely_bot");
  visit([enquiry], "likely_human", 1);
  visit([enquiry], "likely_human", 2, "-8 days");
  visit([["contact_submission", "/contact", 0, "+1 second"]]);
  const report = read();
  const timing = report.timeToConversion;
  assert.equal(timing.overall.sessions, report.overall.converted);
  assert.equal(timing.overall.timedSessions, 3);
  assert.equal(timing.overall.medianElapsedSeconds, 60);
  assert.equal(timing.overall.medianActiveSeconds, 30);
  assert.equal(timing.overall.medianEngagedPages, 0.5);
  assert.equal(timing.direct.medianElapsedSeconds, 0);
  assert.equal(timing.direct.withPageViews, 0);
  assert.equal(timing.contentOnly.medianElapsedSeconds, null);
  assert.equal(timing.intentOnly.medianElapsedSeconds, 60);
  assert.equal(timing.contentAndIntent.medianElapsedSeconds, 180);
  assert.deepEqual(timing.engagedContent, [{ pageKey: "/insights/a", sessions: 2 }]);
  assert.equal(read("likely_human").timeToConversion.overall.medianElapsedSeconds, 30);
});
