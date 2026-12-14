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

test("Services admin handlers preserve legacy redirects, edits and ordering", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE categories(id INTEGER PRIMARY KEY, description TEXT);
    CREATE TABLE service_items(id INTEGER PRIMARY KEY, category_id INTEGER, slug TEXT UNIQUE, description TEXT, icon TEXT, body TEXT, position INTEGER, show_on_homepage INTEGER, card_size TEXT, template_key TEXT, hero_lead TEXT, hero_description TEXT);
    INSERT INTO categories VALUES (1, 'Original'), (2, 'Second');
    INSERT INTO service_items VALUES (1, 1, 'first', 'Original', '', 'Saved body', 0, 0, 'standard', 'custom', '', ''), (2, 2, 'second', 'Second', '', '', 1, 0, 'standard', 'custom', '', '');`);
  const overrides = {
    "@/lib/db": { db },
    "@/lib/relativeRedirect": { relativeRedirect: (url) => new Response(null, { status: 303, headers: { location: url } }) },
    "@/modules/services/serviceItems": { SERVICE_TEMPLATES: [["custom", "Custom"]] },
    "@/lib/uploads": { resolveImageField: async (_form, _field, existing) => existing },
    "@/lib/headingAccents": { applyHeadingAccents: (value) => value },
    "@/lib/reorder": { reorderByIds: (_table, _key, order) => order.forEach((id, position) => db.prepare("UPDATE service_items SET position=? WHERE id=?").run(position, id)) },
    "next/server": { NextResponse: Response },
  };
  const handler = (name) => load(`src/modules/services/adminRoutes/${name}.ts`, overrides).POST;
  const context = (id) => ({ params: Promise.resolve({ id: String(id) }) });
  try {
    assert.equal((await handler("create")()).headers.get("location"), "/admin/categories");
    assert.equal((await handler("delete")({}, context(1))).headers.get("location"), "/admin/categories");
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM service_items").get().n, 2);
    const form = new FormData();
    form.set("slug", "first-updated"); form.set("description", "Updated"); form.set("template_key", "custom");
    assert.equal((await handler("update")({ url: "http://localhost/api/admin/services/1", formData: async () => form }, context(1))).headers.get("location"), "/admin/categories");
    assert.deepEqual({ ...db.prepare("SELECT slug, description, body FROM service_items WHERE id=1").get() }, { slug: "first-updated", description: "Updated", body: "Saved body" });
    assert.equal(db.prepare("SELECT description FROM categories WHERE id=1").get().description, "Updated");
    form.set("slug", "second");
    assert.match((await handler("update")({ url: "http://localhost/api/admin/services/1", formData: async () => form }, context(1))).headers.get("location"), /error=/);
    assert.equal(db.prepare("SELECT slug FROM service_items WHERE id=1").get().slug, "first-updated");
    assert.equal((await handler("update")({ url: "http://localhost/api/admin/services/99", formData: async () => form }, context(99))).status, 404);
    const move = new FormData(); move.set("direction", "up");
    assert.equal((await handler("move")({ formData: async () => move }, context(2))).status, 303);
    assert.equal(db.prepare("SELECT position FROM service_items WHERE id=2").get().position, 0);
    assert.equal((await handler("reorder")({ json: async () => ({ order: ["1", "2"] }) })).status, 200);
    assert.equal(db.prepare("SELECT position FROM service_items WHERE id=1").get().position, 0);
  } finally { db.close(); }
});
