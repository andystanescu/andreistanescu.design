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

test("historical dashboard counts evidence and onward journeys using stored paths", () => {
  const db = new DatabaseSync(":memory:");
  try {
    load("src/lib/database/migrations/0001-create-core.ts").createCoreSchema(db);
    load("src/lib/database/migrations/0010-extension-engagement-rules.ts").createExtensionEngagementRules(db);
    db.exec(`INSERT INTO engagement_sessions(session_id, actor_class, engagement_level) VALUES ('one','uncertain','engaged');
      INSERT INTO engagement_pages(session_id, page_key, content_type, content_id, title) VALUES ('one','/services/recorded-path','service','old-id','Service');
      INSERT INTO engagement_events(event_key,session_id,page_key,event_type,detail) VALUES
        ('a','one','/services/recorded-path','page_view',''), ('b','one','/services/recorded-path','action','evidence_open'), ('c','one','/contact','page_view','');`);
    const { getEngagementDashboardData, recordEngagementBatch, recordAnalyticsEvent } = load("src/lib/analytics.ts", { "@/lib/journeyAccess": { readJourneyAccess: () => [] },
      "@/lib/journeyStages": require("../src/lib/journeyStages.ts"), "@/lib/db": { db }, "@/lib/auth": { getSessionSecret: () => "unused" },
      "@/lib/engagementOverview": require("../src/lib/engagementOverview.ts"), "@/lib/pageEngagement": require("../src/lib/pageEngagement.ts"),
    "@/lib/engagementMeasurement": { hasHumanEvidence: () => false, MEASUREMENT_VERSION: 2 },
      "@/lib/journeyContext": { normalizeJourneyCountry: (v) => v, normalizeJourneySource: (v) => v },
      "@/platform/extensions/engagementRules": load("src/platform/extensions/engagementRules.ts"),
    });
    assert.equal(getEngagementDashboardData("all",{ audience:"likely_human" }).journeyTotal, 0);
    assert.equal(getEngagementDashboardData("all",{ audience:"uncertain" }).journeyTotal, 1);
    const sessionId = crypto.randomUUID();
    const action = { eventId: crypto.randomUUID(), type: "action", pageKey: "/about", contentType: "about", detail: "cv_served" };
    assert.equal(recordEngagementBatch(sessionId, [action], "Browser", "Direct", 2), false);
    assert.equal(getEngagementDashboardData("all").counts.humans, 1);
    assert.equal(recordEngagementBatch(sessionId, [action], "Browser", "Direct", 2, true), true);
    assert.equal(recordEngagementBatch(sessionId, [action], "Browser", "Direct", 2, true), false);
    assert.equal(getEngagementDashboardData("all").journeys.find(item => item.actionCount && item.actions[0].detail==="cv_served").actionCount, 1);
    const source = () => db.prepare("SELECT source FROM engagement_sessions WHERE session_id=?").get(sessionId).source;
    assert.equal(source(), "Source unavailable");
    const view = () => ({ eventId: crypto.randomUUID(), type: "page_view", pageKey: "/about", contentType: "about" });
    assert.equal(recordEngagementBatch(sessionId, [action], "Browser", "Google", 2), false);
    assert.equal(source(), "Source unavailable");
    assert.equal(recordEngagementBatch(sessionId, [view()], "Browser", "LinkedIn", 2), true);
    assert.equal(recordEngagementBatch(sessionId, [view()], "Browser", "Direct", 2), true);
    assert.equal(source(), "LinkedIn");
    const cv = require("../src/lib/cvMetrics.ts");
    const { trackCv } = load("src/lib/cvTracking.ts", {
      "./auth": { verifySessionToken: value => value === "admin" },
      "./analytics": { recordAnalyticsEvent, recordEngagementBatch },
      "./cvMetrics": cv,
      "./engagementMeasurement": { MEASUREMENT_VERSION: 2 },
      "./journeyContext": { journeyCountryFromHeaders: () => "" },
    });
    const request = { headers: new Headers(), method: "POST", cookies: { get: () => undefined } };
    const context = { sessionId, pageKey: "/about/cv" };
    const purpose = { id: "design", name: "Design" };
    trackCv(request, "download", purpose, context);
    trackCv(request, "cv_redirect", undefined, context);
    trackCv(request, "cv_select", purpose, context);
    trackCv({ ...request, cookies: { get: () => ({value:"admin"}) } }, "download", purpose, context);
    trackCv({ ...request, method:"HEAD" }, "download", purpose, context);
    const metrics = cv.readCvMetrics(db, "all", [purpose]);
    assert.equal(metrics.totals.download, 1);
    assert.equal(metrics.totals.cv_redirect, 1);
    assert.equal(metrics.rows[1].cv_select, 1);
    assert.equal(metrics.unlinked, 0);
    const service = getEngagementDashboardData("all").content.find((item) => item.type === "service");
    assert.equal(service.pageKey, "/services/recorded-path");
    assert.equal(service.onward, 1);
    assert.equal(service.evidenceOpened, 1);
  } finally { db.close(); }
});
