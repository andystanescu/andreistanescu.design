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
    db.exec(`INSERT INTO engagement_sessions(session_id, actor_class, engagement_level) VALUES ('one','uncertain','engaged');
      INSERT INTO engagement_pages(session_id, page_key, content_type, content_id, title) VALUES ('one','/services/recorded-path','service','old-id','Service');
      INSERT INTO engagement_events(event_key,session_id,page_key,event_type,detail) VALUES
        ('a','one','/services/recorded-path','page_view',''), ('b','one','/services/recorded-path','action','evidence_open'), ('c','one','/contact','page_view','');`);
    const { getEngagementDashboardData } = load("src/lib/analytics.ts", {
      "@/lib/db": { db }, "@/lib/auth": { getSessionSecret: () => "unused" },
      "@/lib/engagementMeasurement": { hasHumanEvidence: () => false, MEASUREMENT_VERSION: 2 },
      "@/lib/journeyContext": { normalizeJourneyCountry: (v) => v, normalizeJourneySource: (v) => v },
      "@/platform/extensions/engagementRules": load("src/platform/extensions/engagementRules.ts"),
    });
    const service = getEngagementDashboardData("all").content.find((item) => item.type === "service");
    assert.equal(service.pageKey, "/services/recorded-path");
    assert.equal(service.onward, 1);
    assert.equal(service.evidenceOpened, 1);
  } finally { db.close(); }
});
