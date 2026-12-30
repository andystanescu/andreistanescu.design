import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCoreSchema } from "../src/lib/database/migrations/0001-create-core.ts";
import { readAcquisitionPerformance } from "../src/lib/acquisitionPerformance.ts";
import { readEngagementOverview } from "../src/lib/engagementOverview.ts";
import { readHighIntent } from "../src/lib/highIntent.ts";

const now = new Date("2026-02-15T12:00:00Z");
function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  createCoreSchema(db);
  const session = db.prepare(`INSERT INTO engagement_sessions
    (session_id, source, country, engagement_level, measurement_version, actor_class, started_at)
    VALUES(?,?,?,?,?,?,datetime(?,?))`);
  const event = db.prepare(`INSERT INTO engagement_events
    (event_key, session_id, page_key, event_type, detail, content_type, created_at)
    VALUES(?,?,?,?,?,?,datetime(?,?))`);
  function visit(source, actions = [], { country = "", level = "visited", version = 2, actor = "likely_human", offset = "-1 hour" } = {}) {
    const id = crypto.randomUUID();
    session.run(id, source, country, level, version, actor, now.toISOString(), offset);
    for (const name of actions) {
      const detail = typeof name === "string" ? name : name.detail;
      const study = detail === "case_unlock" && !name.wrongPage;
      event.run(crypto.randomUUID(), id, study ? "/work/test" : "/about", name.type ?? "action",
        detail, study ? "case_study" : "page", now.toISOString(), name.offset ?? offset);
    }
  }
  return { db, visit, read: (audience = "combined") => readAcquisitionPerformance(db, "7d", audience, now) };
}

const cv = "cv_served", unlock = "case_unlock", form = "contact_submission";

test("source totals reconcile with overview actions and eligible conversion sessions", t => {
  const { visit, read, db } = fixture(t);
  visit("LinkedIn", [cv, cv, unlock, unlock, form, form], { level: "deep" });
  visit("LinkedIn", [form, cv, unlock], { level: "engaged" });
  visit("LinkedIn", ["cv_download", "cv_preview", "cv_redirect", "remembered_access",
    { detail: unlock, wrongPage: true }, { detail: cv, type: "interaction" }]);
  visit("Direct", [form], { version: 1 });
  visit("Campaign · LinkedIn", [unlock]);
  const { totals, sources, channels } = read();
  const overview = readEngagementOverview(db, "7d", now).current;
  const intent = readHighIntent(db, "7d", "combined", now);
  for (const key of ["sessions","engaged","deep","enquiries"]) assert.equal(totals[key], overview[key]);
  for (const key of ["eligible","highIntent","converted","convertedAfterIntent"]) assert.equal(totals[key], intent[key]);
  assert.equal(totals.excluded, 1);
  assert.equal(totals.enquiries, 4);
  const row = sources[0];
  assert.equal(row.source, "LinkedIn");
  assert.deepEqual([row.sessions, row.engaged, row.deep, row.highIntent, row.enquiries, row.converted, row.convertedAfterIntent],
    [3, 2, 1, 1, 3, 2, 1]);
  assert.deepEqual([row.cvDownloads, row.cvDownloadSessions, row.caseUnlocks, row.caseUnlockSessions], [3, 2, 3, 2]);
  assert.equal(channels.find(row => row.channel === "Campaign").caseUnlocks, 1);
  for (const key of Object.keys(totals).filter(k => !k.endsWith("Rate") && k !== "enquiryRateAfterIntent")) {
    for (const rows of [sources, channels]) assert.equal(rows.reduce((sum, row) => sum + row[key], 0), totals[key], key);
  }
});

test("normalised sources merge while channel rates use pooled counts and independent thresholds", t => {
  const { visit, read } = fixture(t);
  for (let i = 0; i < 19; i++) visit(i % 2 ? "www.google.co.uk" : "Google", [cv], { level: "engaged" });
  visit("Google", [form], { version: 1 });
  visit("Bing", [unlock, form]);
  const { sources, channels } = read();
  assert.equal(sources.length, 2);
  assert.equal(sources[0].engagementRate, 19 / 20);
  assert.equal(sources[0].conversionRate, null);
  assert.equal(sources[0].highIntentRate, null);
  assert.equal(sources[0].enquiryRateAfterIntent, null);
  assert.equal(channels.length, 1);
  assert.equal(channels[0].channel, "Search");
  assert.equal(channels[0].engagementRate, 19 / 21);
  assert.equal(channels[0].highIntentRate, 1);
  assert.equal(channels[0].conversionRate, 1 / 20);
  assert.equal(channels[0].enquiryRateAfterIntent, 1 / 20);
});

test("source reporting respects audience, start window, report cutoff and unknown sources", t => {
  const { visit, read } = fixture(t);
  assert.deepEqual(read().sources, []);
  assert.equal(read().totals.conversionRate, null);
  visit("Direct", [form], { actor: "verified_bot" });
  visit("Direct", [cv], { actor: "likely_bot" });
  visit("Direct", [unlock], { offset: "-8 days" });
  visit("Direct", [form], { offset: "+1 second" });
  visit("Source unavailable", [{ detail: cv, offset: "+1 second" }], { actor: "uncertain" });
  visit("WWW.Example.org", [], { offset: "-7 days" });
  assert.equal(read().totals.sessions, 2);
  assert.equal(read("uncertain").channels[0].channel, "Unknown");
  assert.equal(read("uncertain").totals.cvDownloads, 0);
  assert.equal(read("likely_human").sources[0].source, "example.org");
  assert.equal(read("likely_human").channels[0].channel, "Referral");
});

test("countries combine sources and aliases without double counting sessions or repeated actions", t => {
  const { visit, read } = fixture(t);
  visit("Google", [cv, cv, unlock, form, form], { country: " gb ", level: "deep" });
  visit("Direct", [form, unlock], { country: "UK", level: "engaged" });
  visit("Google", [cv], { country: "GB" });
  visit("Google", [form], { country: "US" });
  visit("Google", [cv], { country: "CA" });
  visit("LinkedIn", [form], { country: "XX" });
  const { geography, totals, sources } = read();
  assert.equal(sources.find(row => row.source === "Google").sessions, 4);
  assert.deepEqual(geography.countries.map(row => row.code), ["GB", "CA", "US"]);
  const uk = geography.countries[0];
  assert.equal(uk.name, "United Kingdom");
  assert.deepEqual([uk.sessions, uk.engaged, uk.deep, uk.highIntent, uk.enquiries, uk.converted, uk.convertedAfterIntent],
    [3, 2, 1, 2, 3, 2, 1]);
  assert.deepEqual([uk.cvDownloads, uk.cvDownloadSessions, uk.caseUnlocks, uk.caseUnlockSessions], [3, 2, 2, 2]);
  for (const key of Object.keys(geography.unavailable)) {
    assert.equal(geography.countries.reduce((sum, row) => sum + row[key], geography.unavailable[key]), totals[key], key);
  }
  assert.equal(geography.knownSessions, 5);
  assert.equal(geography.coverageRate, null);
});

test("each country's rates require their own sample, including the post-intent denominator", t => {
  const { visit, read } = fixture(t);
  for (let i = 0; i < 19; i++) visit("Direct", [cv], { country: "DE", level: "engaged" });
  visit("Google", [form], { country: "DE", version: 1 });
  visit("Bing", [unlock, form], { country: "FR" });
  let [de, fr] = read().geography.countries;
  assert.equal(de.engagementRate, 19 / 20);
  assert.equal(de.highIntentRate, null);
  assert.equal(de.conversionRate, null);
  assert.equal(fr.conversionRate, null);
  visit("Direct", [form], { country: "DE" });
  de = read().geography.countries[0];
  assert.equal(de.highIntentRate, 19 / 20);
  assert.equal(de.conversionRate, 1 / 20);
  assert.equal(de.enquiryRateAfterIntent, null);
  visit("Google", [cv, form], { country: "DE" });
  assert.equal(read().geography.countries[0].enquiryRateAfterIntent, 1 / 20);
});

test("coverage keeps unlocated sessions outside country rows and respects filters", t => {
  const { visit, read } = fixture(t);
  assert.equal(read().geography.coverageRate, null);
  for (const country of ["", "XX", "ZZ", "EU", "UN", "EZ", "XA", "XB", "AN", "T1", "USA", "123"]) {
    visit("Direct", [], { country });
  }
  assert.deepEqual(read().geography.countries, []);
  for (let i = 0; i < 8; i++) visit("Google", [], { country: "RO", actor: "uncertain" });
  visit("Google", [], { country: "CA", actor: "verified_bot" });
  visit("Google", [], { country: "CA", offset: "-8 days" });
  assert.equal(read().geography.coverageRate, 8 / 20);
  assert.equal(read().geography.unavailable.sessions, 12);
  assert.equal(read("uncertain").geography.knownSessions, 8);
  assert.equal(read("likely_human").geography.knownSessions, 0);
});
