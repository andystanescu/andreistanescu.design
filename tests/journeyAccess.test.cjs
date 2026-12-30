const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const ts = require("typescript");

function load(path, overrides = {}) {
  const js = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", js)((name) => Object.hasOwn(overrides, name) ? overrides[name] : require(name), loaded, loaded.exports);
  return loaded.exports;
}

test("only verified unlocks qualify and remembered labels do not create views", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  load("src/lib/database/migrations/0001-create-core.ts").createCoreSchema(db);
  load("src/lib/database/migrations/0010-extension-engagement-rules.ts").createExtensionEngagementRules(db);
  db.exec("ALTER TABLE case_studies ADD COLUMN password_hashes TEXT; ALTER TABLE case_studies ADD COLUMN password_required INTEGER DEFAULT 1");
  const bcrypt = require("bcryptjs");
  const entries = ["First","Second"].map(name => ({ name, hash: bcrypt.hashSync(name + "-test", 4) }));
  db.prepare("INSERT INTO case_studies(slug,eyebrow,title,description,password_hashes) VALUES ('demo','','Study','',?)").run(JSON.stringify(entries));
  const deps = {
    "@/lib/auth": { getSessionSecret: () => "test-only", verifySessionToken: token => token === "admin" },
    "@/lib/journeyStages": require("../src/lib/journeyStages.ts"), "@/lib/db": { db }, "@/lib/engagementOverview": require("../src/lib/engagementOverview.ts"),
    "@/lib/pageEngagement": require("../src/lib/pageEngagement.ts"),
    "@/lib/engagementMeasurement": { hasHumanEvidence: () => false, MEASUREMENT_VERSION: 2 },
    "@/lib/journeyContext": { normalizeJourneyCountry: v => v, normalizeJourneySource: v => v, journeyCountryFromHeaders: () => "" },
    "@/platform/extensions/engagementRules": load("src/platform/extensions/engagementRules.ts"),
    bcryptjs: { default: bcrypt },
  };
  const access = deps["@/lib/caseStudyAccess"] = load("src/lib/caseStudyAccess.ts", deps);
  const journey = deps["@/lib/journeyAccess"] = load("src/lib/journeyAccess.ts", deps);
  const analytics = deps["@/lib/analytics"] = load("src/lib/analytics.ts", deps);
  const { POST } = load("src/app/api/case-studies/[slug]/unlock/route.ts", deps);
  const { readHighIntent } = require("../src/lib/highIntent.ts");
  const first = crypto.randomUUID(), second = crypto.randomUUID();
  const view = id => analytics.recordEngagementBatch(id, [{ eventId: crypto.randomUUID(), pageKey: "/", type: "page_view", contentType: "home" }], "Browser", "Direct", 2);
  view(first);
  const unlock = (password, admin = false) => POST({
    headers: new Headers({ "x-card-unlock": "1" }), cookies: { get: () => admin ? { value: "admin" } : undefined },
    formData: () => new Map([["password",password],["engagementSession",first]]),
  }, { params: { slug: "demo" } });
  assert.equal((await unlock("incorrect")).status, 401);
  await unlock("First-test", true);
  assert.equal(analytics.recordEngagementBatch(first, [{ eventId: crypto.randomUUID(), type: "action", pageKey: "/work/demo", contentType: "case_study", detail: "case_unlock" }], "Browser"), false);
  assert.equal(readHighIntent(db,"all").highIntent, 0);
  const response = await unlock("Second-test");
  const cookie = response.cookies.get(access.caseStudyAccessCookieName("demo"));
  const hashes = entries.map(e => e.hash);
  assert.ok(access.verifyCaseStudyAccessToken(cookie.value, "demo", hashes));
  assert.equal(access.rememberedReference(cookie.value, "other", hashes), null);
  assert.equal(access.rememberedReference(cookie.value, "demo", hashes.slice(1)), null);
  const now = Date.now;
  try {
    Date.now = () => now() + 31 * 86400000;
    assert.equal(access.verifyCaseStudyAccessToken(cookie.value, "demo", hashes), false);
  } finally { Date.now = now; }
  journey.recordRememberedAccess(db,first,[cookie]);
  assert.deepEqual(analytics.getEngagementDashboardData("all").journeys[0].access, [{ label: "Second", title: "Study", unlocked: true }]);
  view(second);
  journey.recordRememberedAccess(db,second,[{ ...cookie, value: cookie.value+"x" }]);
  assert.deepEqual(journey.readJourneyAccess(db,second), []);
  journey.recordRememberedAccess(db,second,[cookie]);
  journey.recordRememberedAccess(db,second,[cookie]);
  assert.deepEqual(journey.readJourneyAccess(db,second), [{ label: "Second", title: "Study", unlocked: false }]);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM engagement_events WHERE event_type='remembered_access'").get().n,1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM engagement_pages WHERE session_id=?").get(second).n,1);
  const filtered = analytics.getEngagementDashboardData("all", { journeyFilters: { stages: [], signals: ["case_unlock"] } });
  assert.equal(filtered.journeyTotal,1);
  assert.equal(filtered.journeys[0].access[0].unlocked,true);
  assert.equal(filtered.counts.humans,2);
  assert.equal(analytics.getEngagementDashboardData("all",{ journeyFilters: { stages:["enquiry"], signals:[] } }).journeys.length,0);
  const journeys = analytics.getEngagementDashboardData("all").journeys;
  assert.equal(journeys.find(j => j.access[0].unlocked).progress.stage, "high_intent");
  assert.equal(journeys.find(j => !j.access[0].unlocked).progress.firstIntent, null);
  assert.equal(readHighIntent(db,"all").highIntent, 1);
  assert.doesNotMatch(JSON.stringify(db.prepare("SELECT * FROM engagement_events").all()), /Second|\$2[ab]\$/);
  db.exec("UPDATE case_studies SET password_hashes='[]'");
  assert.equal(journey.readJourneyAccess(db,first)[0].label, "Removed password");
});
