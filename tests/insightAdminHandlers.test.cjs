const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const ts = require("typescript");

function load(path, overrides) {
  const js = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", js)((name) => Object.hasOwn(overrides, name) ? overrides[name] : require(name), module, module.exports);
  return module.exports;
}

test("Insights admin actions preserve create, edit, ordering, publication and delete", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE insights(id INTEGER PRIMARY KEY, slug TEXT UNIQUE, title TEXT, excerpt TEXT, body TEXT, cover_image TEXT, thumbnail_image TEXT, published_at TEXT, scheduled_at TEXT, position INTEGER, published INTEGER, category TEXT, author TEXT, tags TEXT, meta_title TEXT, meta_description TEXT, meta_keywords TEXT, canonical_url TEXT, og_image TEXT, no_index INTEGER);
    CREATE TABLE insight_categories(insight_id INTEGER, category TEXT);`);
  const overrides = {
    "@/lib/db": { db },
    "@/lib/relativeRedirect": { relativeRedirect: (url) => new Response(null, { status: 303, headers: { location: url } }) },
    "@/lib/uploads": { resolveImageField: async (_form, _field, existing) => existing },
    "@/lib/headingAccents": { applyHeadingAccents: (value) => value },
    "@/lib/settings": { getSettings: () => ({ author_name: "Test author" }) },
    "@/lib/dateUtils": { todayInputValue: () => "2026-01-01", dateInputValue: (date) => date || "2026-01-01" },
    "@/modules/insights/migration": { setInsightCategory: (db, id, category) => { db.prepare("DELETE FROM insight_categories WHERE insight_id=?").run(id); if (category) db.prepare("INSERT INTO insight_categories VALUES (?, ?)").run(id, category); } },
    "@/lib/reorder": { reorderByIds: (_table, _key, ids) => ids.forEach((id, position) => db.prepare("UPDATE insights SET position=? WHERE id=?").run(position, id)) },
    "next/server": { NextResponse: Response },
  };
  const handler = (name) => load(`src/modules/insights/adminRoutes/${name}.ts`, overrides).POST;
  const request = (form) => ({ url: "http://localhost/api/admin/insights", formData: async () => form });
  const context = (id) => ({ params: Promise.resolve({ id: String(id) }) });
  const form = (slug, title) => { const f = new FormData(); f.set("slug", slug); f.set("title", title); f.set("excerpt", "Description"); f.set("category", "Design"); return f; };
  try {
    assert.equal((await handler("create")(request(form("first", "First")))).status, 303);
    assert.equal((await handler("create")(request(form("second", "Second")))).status, 303);
    const first = db.prepare("SELECT * FROM insights WHERE slug='first'").get();
    const second = db.prepare("SELECT * FROM insights WHERE slug='second'").get();
    assert.equal(second.position, 0);
    assert.equal(first.position, 1);
    const updated = form("first", "Updated"); updated.set("published", "on");
    assert.equal((await handler("update")(request(updated), context(first.id))).status, 303);
    assert.equal(db.prepare("SELECT title, published FROM insights WHERE id=?").get(first.id).title, "Updated");
    assert.equal(db.prepare("SELECT published FROM insights WHERE id=?").get(first.id).published, 1);
    assert.equal(db.prepare("SELECT category FROM insight_categories WHERE insight_id=?").get(first.id).category, "Design");
    await handler("toggle")({}, context(first.id));
    assert.equal(db.prepare("SELECT published FROM insights WHERE id=?").get(first.id).published, 0);
    const move = new FormData(); move.set("direction", "up");
    await handler("move")({ formData: async () => move }, context(first.id));
    assert.equal(db.prepare("SELECT position FROM insights WHERE id=?").get(first.id).position, 0);
    await handler("reorder")({ json: async () => ({ order: [String(second.id), String(first.id)] }) });
    assert.equal(db.prepare("SELECT position FROM insights WHERE id=?").get(second.id).position, 0);
    assert.match((await handler("create")(request(form("first", "Duplicate")))).headers.get("location"), /error=/);
    assert.equal(db.prepare("SELECT position FROM insights WHERE id=?").get(second.id).position, 0);
    await handler("delete")({}, context(first.id));
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM insights WHERE id=?").get(first.id).n, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM insight_categories WHERE insight_id=?").get(first.id).n, 0);
  } finally { db.close(); }
});
