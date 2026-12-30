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

test("Services engagement thresholds match the legacy rules across extension states", () => {
  const db = new DatabaseSync(":memory:");
  const { createCoreSchema } = load("src/lib/database/migrations/0001-create-core.ts");
  const { createExtensionEngagementRules } = load("src/lib/database/migrations/0010-extension-engagement-rules.ts");
  const { registerEngagementRules, readEngagementRules, extensionEngagement } = load("src/platform/extensions/engagementRules.ts");
  createCoreSchema(db);
  db.exec("INSERT INTO engagement_sessions(session_id, engagement_level) VALUES ('old', 'deep'); INSERT INTO engagement_pages(session_id, page_key, content_type, engagement_level) VALUES ('old', '/services/design', 'service', 'deep');");
  createExtensionEngagementRules(db);
  const legacy = readEngagementRules(db).get("service");
  let enabled = true;
  const service = { id: "services", isEnabled: () => enabled, analytics: { detailType: "service", engagement: legacy } };
  try {
    for (const registry of [[service], [service], []]) {
      registerEngagementRules(db, registry);
      const rule = readEngagementRules(db).get("service");
      for (const seconds of [0, 44, 45, 89, 90, 119, 120]) for (const depth of [0, 59, 60, 74, 75]) for (const interactions of [0, 1]) {
        const actual = extensionEngagement(rule, { active_seconds: seconds, max_depth: depth, interaction_count: interactions });
        assert.deepEqual(actual, { engaged: (seconds >= 45 && depth >= 60) || (seconds >= 90 && interactions >= 1), deep: seconds >= 120 && depth >= 75 && interactions >= 1 });
      }
      enabled = false;
    }
    assert.equal(db.prepare("SELECT engagement_level FROM engagement_pages WHERE session_id='old'").get().engagement_level, "deep");
    assert.equal(db.prepare("SELECT engagement_level FROM engagement_sessions WHERE session_id='old'").get().engagement_level, "deep");
    assert.throws(() => registerEngagementRules(db, [{ ...service, id: "other" }]), /already owned/);
    assert.throws(() => registerEngagementRules(db, [{ ...service, analytics: { detailType: "service", engagement: { ...legacy, engagedDepth: 101 } } }]), /Invalid engagement rule/);
  } finally { db.close(); }
});

test("event processing uses retained rules when the extension is not registered", () => {
  const db = new DatabaseSync(":memory:");
  const { randomUUID } = require("node:crypto");
  load("src/lib/database/migrations/0001-create-core.ts").createCoreSchema(db);
  load("src/lib/database/migrations/0010-extension-engagement-rules.ts").createExtensionEngagementRules(db);
  const rules = load("src/platform/extensions/engagementRules.ts");
  const { recordEngagementBatch } = load("src/lib/analytics.ts", { "@/lib/journeyAccess": { readJourneyAccess: () => [] }, "@/lib/journeyStages": require("../src/lib/journeyStages.ts"), "@/lib/db": { db }, "@/lib/auth": { getSessionSecret: () => "unused" }, "@/lib/engagementOverview": require("../src/lib/engagementOverview.ts"), "@/lib/pageEngagement": require("../src/lib/pageEngagement.ts"),
    "@/lib/engagementMeasurement": { hasHumanEvidence: () => true, MEASUREMENT_VERSION: 2 }, "@/lib/journeyContext": { normalizeJourneyCountry: (v) => v, normalizeJourneySource: (v) => v }, "@/platform/extensions/engagementRules": rules });
  const session = randomUUID();
  const event = (type, value, detail = "") => ({ eventId: randomUUID(), type, value, detail, pageKey: "/services/design", contentType: "service", contentId: "design" });
  try {
    assert.equal(recordEngagementBatch(session, [event("page_view", 0), event("depth", 60), event("attention", 45)], "Browser", "Direct", 2), true);
    assert.equal(db.prepare("SELECT engagement_level FROM engagement_pages WHERE session_id = ?").get(session).engagement_level, "engaged");
    assert.equal(recordEngagementBatch(session, [event("depth", 75), event("interaction", 0, "pointer"), event("attention", 60), event("attention", 15)], "Browser", "Direct", 2), true);
    assert.equal(db.prepare("SELECT engagement_level FROM engagement_pages WHERE session_id = ?").get(session).engagement_level, "deep");
  } finally { db.close(); }
});
