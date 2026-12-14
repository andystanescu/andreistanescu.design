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

test("Insights contributes only published, available articles matching a category or alias", () => {
  const db = new DatabaseSync(":memory:");
  const { calculateReadingTime } = load("src/lib/readingTime.ts");
  const { insightServiceEvidence } = load("src/modules/insights/serviceEvidence.ts", { "@/lib/readingTime": { calculateReadingTime } });
  const { collectServiceEvidence } = load("src/platform/extensions/serviceEvidence.ts");
  db.exec(`CREATE TABLE insights(id INTEGER PRIMARY KEY, slug TEXT, title TEXT, excerpt TEXT, body TEXT, category TEXT, published INTEGER, scheduled_at TEXT, position INTEGER);
    INSERT INTO insights VALUES (1, 'old-topic', 'Alias', 'Alias excerpt', '<p>One two</p>', 'Old & Topic', 1, '', 2),
      (2, 'current', 'Current', 'Current excerpt', 'Words', 'Current Topic', 1, '', 1),
      (3, 'draft', 'Draft', '', '', 'Current Topic', 0, '', 0),
      (4, 'future', 'Future', '', '', 'Current Topic', 1, '2027-01-01 00:00:00', 0),
      (5, 'other', 'Other', '', '', 'Unrelated', 1, '', 0),
      (6, 'scheduled', 'Scheduled', '', '', 'Current Topic', 1, '2026-01-01 00:00:00', 0);`);
  let enabled = true;
  const insights = { id: "insights", isEnabled: () => enabled, serviceEvidence: insightServiceEvidence };
  const args = ["Current Topic", "Old Topic"];
  try {
    const result = collectServiceEvidence(db, [insights], args, "2026-12-14 12:00:00");
    assert.deepEqual(result.map((item) => item.title), ["Scheduled", "Current", "Alias"]);
    assert.deepEqual(result[2], { type: "article", title: "Alias", description: "Alias excerpt", metadata: "1 MIN READ", href: "/insights/old-topic" });
    enabled = false;
    db.exec("DROP TABLE insights");
    assert.deepEqual(collectServiceEvidence(db, [insights], args, "2026-12-14 12:00:00"), []);
    assert.deepEqual(collectServiceEvidence(db, [], args, "2026-12-14 12:00:00"), []);
  } finally { db.close(); }
});
