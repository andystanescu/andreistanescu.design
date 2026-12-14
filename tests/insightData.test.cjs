const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const ts = require("typescript");

function load(path, overrides) {
  const js = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", js)((name) => Object.hasOwn(overrides, name) ? overrides[name] : require(name), loaded, loaded.exports);
  return loaded.exports;
}

test("article queries preserve editorial order, availability and disabled behavior", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE insights(id INTEGER PRIMARY KEY, slug TEXT, title TEXT, published INTEGER, scheduled_at TEXT, position INTEGER);
    INSERT INTO insights VALUES (1,'older','Older',1,'',2), (2,'first','First',1,'',0), (3,'scheduled-past','Past',1,'2026-01-01 00:00:00',1), (4,'draft','Draft',0,'',-1), (5,'future','Future',1,'2027-01-01 00:00:00',-2), (6,'café','Encoded',1,'',3);`);
  let enabled = true;
  const data = load("src/modules/insights/insights.ts", { "@/lib/db": { db }, "@/lib/dateUtils": { ukDateTimeValue: () => "2026-12-14 12:00:00" }, "@/lib/features": { insightsAvailable: () => enabled } });
  try {
    assert.deepEqual(data.getInsights().map((item) => item.slug), ["first", "scheduled-past", "older", "café"]);
    assert.deepEqual(data.getHomepageInsights().map((item) => item.slug), ["first", "scheduled-past", "older"]);
    assert.equal(data.getInsightBySlug("caf%C3%A9").title, "Encoded");
    assert.equal(data.getInsightBySlug("future"), undefined);
    assert.equal(data.getInsightBySlug("draft"), undefined);
    assert.equal(data.getInsightBySlug("draft", true).title, "Draft");
    assert.equal(data.getInsightBySlug("%E0%A4%A"), undefined);
    const related = data.getRandomInsights("first", 10).map((item) => item.slug);
    assert.deepEqual(related.sort(), ["café", "older", "scheduled-past"]);
    enabled = false;
    db.exec("DROP TABLE insights");
    assert.deepEqual(data.getInsights(), []);
    assert.deepEqual(data.getHomepageInsights(), []);
    assert.equal(data.getInsightBySlug("first", true), undefined);
    assert.deepEqual(data.getRandomInsights("first", 10), []);
  } finally { db.close(); }
});
