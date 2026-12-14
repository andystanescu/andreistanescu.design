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
      if (name.startsWith(".")) return load(path.join(path.dirname(filename), name.endsWith(".ts") ? name : `${name}.ts`));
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

test("dedicated-page toggle retains content and assignments and is unavailable without Services", async () => {
  const db = new DatabaseSync(":memory:");
  const installedExtensions = [];
  let enabled = true;
  const load = createLoader({ "@/lib/db": { db }, "@/platform/extensions/installed": { installedExtensions }, "@/lib/features": { servicesAvailable: () => enabled }, "@/lib/relativeRedirect": { relativeRedirect: (url) => new Response(null, { status: 303, headers: { location: url } }) } });
  try {
    const services = load("src/modules/services/extension.ts").servicesExtension;
    installedExtensions.push(services);
    load("src/lib/database/initialize.ts").initializeDatabase(db, installedExtensions);
    db.prepare("INSERT INTO categories(name, description, position) VALUES (?, ?, ?)").run("Toggle test", "Description", 99);
    const id = db.prepare("SELECT id FROM categories WHERE name = ?").get("Toggle test").id;
    db.prepare("INSERT INTO case_studies(slug, eyebrow, title, description, category) VALUES (?, ?, ?, ?, ?)").run("toggle-test", "Case study", "Case", "Description", "Toggle test");
    const study = db.prepare("SELECT id FROM case_studies WHERE slug = ?").get("toggle-test").id;
    db.prepare("INSERT INTO case_study_categories(case_study_id, category_id, position) VALUES (?, ?, 0)").run(study, id);
    const toggle = load("src/app/api/admin/categories/[id]/service/route.ts").POST;
    async function set(value, categoryId = id) { const form = new FormData(); if (value) form.set("enabled", "1"); return toggle({ formData: async () => form }, { params: Promise.resolve({ id: String(categoryId) }) }); }
    assert.equal((await set(true)).status, 303);
    db.prepare("UPDATE service_items SET hero_lead = ?, section_content = ? WHERE category_id = ?").run("Keep this", '{"custom":{"workTitle":"Saved"}}', id);
    const original = db.prepare("SELECT id, slug FROM service_items WHERE category_id = ?").get(id);
    assert.equal((await set(false)).status, 303);
    assert.equal(db.prepare("SELECT service_enabled FROM service_items WHERE category_id = ?").get(id).service_enabled, 0);
    assert.equal((await set(true)).status, 303);
    const restored = db.prepare("SELECT id, slug, service_enabled, hero_lead, section_content FROM service_items WHERE category_id = ?").get(id);
    assert.deepEqual({ ...restored }, { ...original, service_enabled: 1, hero_lead: "Keep this", section_content: '{"custom":{"workTitle":"Saved"}}' });
    assert.ok(db.prepare("SELECT 1 FROM case_study_categories WHERE case_study_id = ? AND category_id = ?").get(study, id));
    assert.equal((await set(true, "bad")).status, 400);
    assert.equal((await set(true, 999999)).status, 404);
    enabled = false;
    assert.equal((await set(false)).status, 404);
    installedExtensions.length = 0;
    assert.equal((await set(false)).status, 404);
    assert.equal(db.prepare("SELECT service_enabled FROM service_items WHERE category_id = ?").get(id).service_enabled, 1);
    installedExtensions.push(services); enabled = true;
    assert.equal((await set(false)).status, 303);
  } finally { db.close(); }
});

test("Insights category hooks retain articles through renames, disablement and removal", async () => {
  const db = new DatabaseSync(":memory:"); const installedExtensions = [];
  let insightsEnabled = true; let servicesEnabled = true;
  const load = createLoader({ "@/lib/db": { db }, "@/platform/extensions/installed": { installedExtensions }, "@/lib/features": { insightsAvailable: () => insightsEnabled, servicesAvailable: () => servicesEnabled }, "@/lib/relativeRedirect": { relativeRedirect: (url) => new Response(null, { status: 303, headers: { location: url } }) }, "@/lib/uploads": { resolveImageField: async (_form, _name, fallback) => fallback } });
  try {
    const insights = load("src/modules/insights/extension.ts").insightsExtension;
    const services = load("src/modules/services/extension.ts").servicesExtension;
    installedExtensions.push(insights, services);
    const initialize = load("src/lib/database/initialize.ts").initializeDatabase;
    initialize(db, installedExtensions);
    db.prepare("INSERT INTO categories(name,description) VALUES (?,?)").run("Article topic", "Topic");
    const id = db.prepare("SELECT id FROM categories WHERE name = ?").get("Article topic").id;
    db.prepare("INSERT INTO category_legacy_names(name,category_id) VALUES (?,?)").run("Article topic", id);
    db.prepare("INSERT INTO insights(slug,title,excerpt,published_at,category) VALUES (?,?,?,?,?)").run("article-topic-test", "Article", "Excerpt", "2026-01-01", "Article topic");
    const articleId = db.prepare("SELECT id FROM insights WHERE slug = ?").get("article-topic-test").id;
    db.prepare("INSERT INTO insight_categories(insight_id,category_id) VALUES (?,?)").run(articleId, id);
    const edit = load("src/app/api/admin/categories/[id]/route.ts").POST;
    const remove = load("src/app/api/admin/categories/[id]/delete/route.ts").POST;
    async function rename(name) { const form = new FormData(); form.set("name", name); return edit({ formData: async () => form }, { params: Promise.resolve({ id: String(id) }) }); }
    const deleteRequest = () => remove({}, { params: Promise.resolve({ id: String(id) }) });
    assert.equal((await rename("Service editor rename")).headers.get("location"), "/admin/categories");
    assert.equal(db.prepare("SELECT category FROM insights WHERE id = ?").get(articleId).category, "Service editor rename");
    servicesEnabled = false;
    assert.equal((await rename("Core editor rename")).headers.get("location"), "/admin/categories");
    assert.equal(db.prepare("SELECT category FROM insights WHERE id = ?").get(articleId).category, "Core editor rename");
    insightsEnabled = false;
    assert.equal((await rename("Disabled rename")).status, 303);
    assert.match((await deleteRequest()).headers.get("location"), /Enable%20Insights/);
    installedExtensions.length = 0;
    assert.match((await deleteRequest()).headers.get("location"), /Enable%20Insights/);
    assert.ok(db.prepare("SELECT id FROM categories WHERE id = ?").get(id));
    assert.ok(db.prepare("SELECT id FROM insights WHERE id = ?").get(articleId));
    insightsEnabled = true; installedExtensions.push(insights);
    initialize(db, installedExtensions);
    assert.equal(db.prepare("SELECT category FROM insights WHERE id = ?").get(articleId).category, "Disabled rename");
    assert.equal((await deleteRequest()).headers.get("location"), "/admin/categories");
    assert.equal(db.prepare("SELECT category FROM insights WHERE id = ?").get(articleId).category, "");
    assert.equal(db.prepare("SELECT 1 FROM insight_categories WHERE insight_id = ?").get(articleId), undefined);
  } finally { db.close(); }
});

test("Core preserves legacy article categories if Insights is absent during upgrade", () => {
  const db = new DatabaseSync(":memory:");
  const load = createLoader({});
  try {
    db.exec("CREATE TABLE insights (id INTEGER PRIMARY KEY, category TEXT); INSERT INTO insights VALUES (1, 'Unmigrated');");
    load("src/lib/database/initialize.ts").initializeDatabase(db, []);
    assert.match(load("src/platform/extensions/categoryGuards.ts").protectRetainedCategoryData(db, [], 1), /Enable Insights/);
  } finally { db.close(); }
});

test("Services category deletion remains safe across disablement, removal and reinstall", async () => {
  const db = new DatabaseSync(":memory:");
  const installedExtensions = [];
  let enabled = true;
  const load = createLoader({ "@/lib/db": { db }, "@/platform/extensions/installed": { installedExtensions }, "@/lib/features": { servicesAvailable: () => enabled }, "@/lib/relativeRedirect": { relativeRedirect: (url) => new Response(null, { status: 303, headers: { location: url } }) } });
  try {
    const service = load("src/modules/services/extension.ts").servicesExtension;
    installedExtensions.push(service);
    const initialize = load("src/lib/database/initialize.ts").initializeDatabase;
    initialize(db, installedExtensions);
    db.prepare("INSERT INTO categories(name, description) VALUES (?, ?)").run("Guarded service", "");
    db.prepare("INSERT INTO categories(name, description) VALUES (?, ?)").run("Unrelated category", "");
    const id = db.prepare("SELECT id FROM categories WHERE name = ?").get("Guarded service").id;
    const other = db.prepare("SELECT id FROM categories WHERE name = ?").get("Unrelated category").id;
    db.prepare("INSERT INTO service_items(slug, title, description, category_id) VALUES (?, ?, ?, ?)").run("guarded-test", "Guarded service", "", id);
    const remove = load("src/app/api/admin/categories/[id]/delete/route.ts").POST;
    const deleteId = (categoryId) => remove({}, { params: Promise.resolve({ id: String(categoryId) }) });
    enabled = false;
    assert.match((await deleteId(id)).headers.get("location"), /Enable%20Services/);
    assert.equal((await deleteId(other)).headers.get("location"), "/admin/categories");
    installedExtensions.length = 0;
    assert.match((await deleteId(id)).headers.get("location"), /Enable%20Services/);
    assert.ok(db.prepare("SELECT 1 FROM service_items WHERE category_id = ?").get(id));
    enabled = true;
    installedExtensions.push(service);
    initialize(db, installedExtensions);
    assert.equal((await deleteId(id)).headers.get("location"), "/admin/categories");
    assert.equal(db.prepare("SELECT 1 FROM service_items WHERE category_id = ?").get(id), undefined);
  } finally { db.close(); }
});
