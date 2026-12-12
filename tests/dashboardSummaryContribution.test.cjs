const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const ts = require("typescript");
function load(path, deps = {}) {
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", code)((name) => deps[name] ?? require(name), loaded, loaded.exports);
  return loaded.exports;
}
const helpers = load("src/lib/dashboardContentChecks.ts");
const { insightDashboardSummary } = load("src/modules/insights/dashboardSummary.ts", { "../../lib/dashboardContentChecks": helpers });
const { dashboardContentSummaries } = load("src/platform/extensions/dashboardContent.ts");
test("article summary preserves counts, scheduled state and review links", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`CREATE TABLE insights (id INTEGER, slug TEXT, title TEXT, excerpt TEXT, body TEXT, tags TEXT, thumbnail_image TEXT, cover_image TEXT, published INTEGER, scheduled_at TEXT, meta_title TEXT, meta_description TEXT, canonical_url TEXT, og_image TEXT);
      INSERT INTO insights VALUES (1,'draft','Draft','','','','','',0,'','','','','');
      INSERT INTO insights VALUES (2,'scheduled','Scheduled','Summary','<p>Body</p>','tag','image','',1,'2099-01-01T10:00','','','','');`);
    const summary = insightDashboardSummary(db, "2026-01-01T10:00");
    assert.deepEqual(summary.stats.map(({ value, href }) => ({ value, href })), [{ value: 1, href: "/admin/insights" }, { value: 1, href: "/admin/insights?status=draft" }]);
    assert.ok(summary.checks.some((item) => item.href === "/admin/insights/1" && item.detail.includes("Draft")));
    assert.ok(summary.checks.some((item) => item.href === "/admin/insights/1" && item.detail === "Missing excerpt"));
    assert.ok(summary.checks.some((item) => item.href === "/admin/insights/2" && item.detail.includes("Scheduled")));
  } finally { db.close(); }
});
test("disabled and absent summaries never query Insights", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const insights = { id: "insights", contractVersion: 1, isEnabled: () => false, dashboardContentSummary: insightDashboardSummary };
    assert.deepEqual(dashboardContentSummaries(db, [], "2026-01-01"), []);
    assert.deepEqual(dashboardContentSummaries(db, [insights], "2026-01-01"), []);
  } finally { db.close(); }
});
