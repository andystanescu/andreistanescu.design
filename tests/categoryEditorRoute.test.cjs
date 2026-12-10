const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

function createLoader(overrides) {
  const cache = new Map();
  function load(file) {
    const filename = path.resolve(file);
    if (cache.has(filename)) return cache.get(filename).exports;
    const loaded = { exports: {} };
    cache.set(filename, loaded);
    const source = fs.readFileSync(filename, "utf8");
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
    const localRequire = (name) => {
      if (Object.hasOwn(overrides, name)) return overrides[name];
      if (name.startsWith("@/")) return load(path.join(process.cwd(), "src", `${name.slice(2)}.ts`));
      if (name.startsWith(".")) return load(path.join(path.dirname(filename), `${name}.ts`));
      return require(name);
    };
    new Function("require", "module", "exports", js)(localRequire, loaded, loaded.exports);
    return loaded.exports;
  }
  return load;
}

test("category and service edits retain content across disabling and removal", async () => {
  const db = new DatabaseSync(":memory:");
  const installedExtensions = [];
  let servicesEnabled = true;
  const load = createLoader({
    "@/lib/db": { db },
    "@/platform/extensions/installed": { installedExtensions },
    "@/lib/features": { insightsAvailable: () => false, servicesAvailable: () => servicesEnabled },
    "@/lib/relativeRedirect": { relativeRedirect: (url) => new Response(null, { status: 303, headers: { location: url } }) },
    "@/lib/uploads": { resolveImageField: async (_form, _name, fallback) => fallback },
  });
  try {
    const service = load("src/modules/services/extension.ts").servicesExtension;
    installedExtensions.push(service);
    load("src/lib/database/initialize.ts").initializeDatabase(db, installedExtensions);
    db.prepare("INSERT INTO categories(name, description, position) VALUES (?, ?, ?)").run("Test category", "Before", 99);
    const id = db.prepare("SELECT id FROM categories WHERE name = ?").get("Test category").id;
    const { POST } = load("src/app/api/admin/categories/[id]/route.ts");
    const save = async (fields) => {
      const form = new FormData();
      for (const [key, value] of Object.entries(fields)) form.set(key, value);
      return POST({ formData: async () => form }, { params: Promise.resolve({ id: String(id) }) });
    };
    let response = await save({ name: "Updated category", description: "Shared description", service_editor: "1", service_enabled: "1", template_key: "custom", hero_lead: "Service headline", section_content: "{}", section_settings: "{}" });
    assert.equal(response.headers.get("location"), "/admin/categories");
    assert.equal(db.prepare("SELECT hero_lead FROM service_items WHERE category_id = ?").get(id).hero_lead, "Service headline");
    response = await save({ name: "Updated category", description: "Shared description", service_editor: "1" });
    assert.equal(response.status, 303);
    assert.equal(db.prepare("SELECT service_enabled FROM service_items WHERE category_id = ?").get(id).service_enabled, 0);
    servicesEnabled = false;
    response = await save({ name: "Core-only rename", description: "Core-only description" });
    assert.equal(response.status, 303);
    assert.equal(db.prepare("SELECT name FROM categories WHERE id = ?").get(id).name, "Core-only rename");
    assert.equal(db.prepare("SELECT hero_lead FROM service_items WHERE category_id = ?").get(id).hero_lead, "Service headline");
    servicesEnabled = true;
    response = await save({ name: "Core-only rename", description: "Core-only description", service_editor: "1", service_enabled: "1", template_key: "custom", hero_lead: "Service headline", section_content: "{}", section_settings: "{}" });
    assert.equal(response.status, 303);
    assert.equal(db.prepare("SELECT service_enabled FROM service_items WHERE category_id = ?").get(id).service_enabled, 1);
    installedExtensions.length = 0;
    response = await save({ name: "No extension", description: "Preserved" });
    assert.equal(response.status, 303);
    assert.equal(db.prepare("SELECT hero_lead FROM service_items WHERE category_id = ?").get(id).hero_lead, "Service headline");
  } finally { db.close(); }
});

test("category-only editing works on a fresh database without service tables", async () => {
  const db = new DatabaseSync(":memory:");
  const load = createLoader({
    "@/lib/db": { db },
    "@/platform/extensions/installed": { installedExtensions: [] },
    "@/lib/features": { insightsAvailable: () => false },
    "@/lib/relativeRedirect": { relativeRedirect: (url) => new Response(null, { status: 303, headers: { location: url } }) },
  });
  try {
    load("src/lib/database/initialize.ts").initializeDatabase(db, []);
    db.prepare("INSERT INTO categories(name, description) VALUES (?, ?)").run("Independent", "Before");
    const id = db.prepare("SELECT id FROM categories WHERE name = ?").get("Independent").id;
    const form = new FormData();
    form.set("name", "Independent updated");
    form.set("description", "After");
    const response = await load("src/app/api/admin/categories/[id]/route.ts").POST({ formData: async () => form }, { params: Promise.resolve({ id: String(id) }) });
    assert.equal(response.headers.get("location"), "/admin/categories");
    assert.equal(db.prepare("SELECT description FROM categories WHERE id = ?").get(id).description, "After");
    assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'service_items'").get(), undefined);
  } finally { db.close(); }
});
