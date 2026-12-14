const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const ts = require("typescript");

function createLoader(overrides = {}) {
  const cache = new Map();
  function load(file) {
    const filename = path.resolve(file);
    if (cache.has(filename)) return cache.get(filename).exports;
    const loaded = { exports: {} };
    cache.set(filename, loaded);
    const js = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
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

test("import endpoint commits content and assets and rolls both back on database errors", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "content-route-"));
  const uploadsDir = path.join(dir, "uploads");
  mkdirSync(uploadsDir);
  const db = new DatabaseSync(":memory:");
  const load = createLoader({
    "@/lib/db": { db },
    "@/lib/uploads": { getUploadsDir: () => uploadsDir },
    "@/lib/features": { insightsAvailable: () => false, servicesAvailable: () => false },
    "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
  });
  try {
    load("src/lib/database/initialize.ts").initializeDatabase(db, []);
    const { POST } = load("src/app/api/admin/content-import/route.ts");
    const send = async (slug, content) => {
      const data = { format: "conscept-content", version: 1, caseStudies: [{ slug, title: "Imported project" }], assets: [{ filename: "cover.png", content: Buffer.from(content).toString("base64") }] };
      const form = new FormData();
      form.set("file", new File([JSON.stringify(data)], "export.json", { type: "application/json" }));
      return POST({ formData: async () => form });
    };
    writeFileSync(path.join(uploadsDir, "cover.png"), "original");
    const success = await send("valid-import", "replacement");
    assert.equal(success.status, 200);
    assert.equal(db.prepare("SELECT title FROM case_studies WHERE slug='valid-import'").get().title, "Imported project");
    assert.equal(readFileSync(path.join(uploadsDir, "cover.png"), "utf8"), "replacement");
    db.exec("CREATE TRIGGER reject_import BEFORE INSERT ON case_studies WHEN NEW.slug='bad-import' BEGIN SELECT RAISE(ABORT, 'rejected'); END;");
    const failed = await send("bad-import", "should not be saved");
    assert.equal(failed.status, 400);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM case_studies WHERE slug='bad-import'").get().count, 0);
    assert.equal(readFileSync(path.join(uploadsDir, "cover.png"), "utf8"), "replacement");
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test("Services export and import preserve records, images and rollback safeguards", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "service-transfer-"));
  const sourceUploads = path.join(dir, "source");
  const targetUploads = path.join(dir, "target");
  mkdirSync(sourceUploads); mkdirSync(targetUploads);
  const sourceDb = new DatabaseSync(":memory:");
  const targetDb = new DatabaseSync(":memory:");
  let enabled = true;
  function makeApp(db, uploadsDir) {
    const installedExtensions = [];
    const load = createLoader({
      "@/lib/db": { db },
      "@/platform/extensions/installed": { installedExtensions },
      "@/lib/uploads": { getUploadsDir: () => uploadsDir },
      "@/lib/features": { insightsAvailable: () => false, servicesAvailable: () => enabled },
      "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    });
    installedExtensions.push(load("src/modules/services/extension.ts").servicesExtension);
    load("src/lib/database/initialize.ts").initializeDatabase(db, installedExtensions);
    return { load, installedExtensions };
  }
  try {
    const source = makeApp(sourceDb, sourceUploads);
    const target = makeApp(targetDb, targetUploads);
    sourceDb.prepare("INSERT INTO categories(name, description, position) VALUES (?, ?, ?)").run("Transfer example", "Category", 99);
    const categoryId = sourceDb.prepare("SELECT id FROM categories WHERE name = ?").get("Transfer example").id;
    sourceDb.prepare("INSERT INTO service_items(category_id, slug, title, description, icon, service_enabled, published, section_content) VALUES (?, ?, ?, ?, ?, 1, 1, ?)").run(categoryId, "transfer-example", "Transfer example", "Description", "/uploads/service-icon.png", '{"custom":{"ctaTitle":"A heading"}}');
    writeFileSync(path.join(sourceUploads, "service-icon.png"), "image-data");
    const get = source.load("src/app/api/admin/content-export/route.ts").GET;
    const response = await get({ nextUrl: new URL("http://localhost/api/admin/content-export?content=services&images=services") });
    assert.equal(response.status, 200);
    const payload = await response.json();
    const record = payload.configuration.services.find((item) => item.slug === "transfer-example");
    assert.equal(record.category_name, "Transfer example");
    assert.equal(payload.assets.find((item) => item.filename === "service-icon.png").content, Buffer.from("image-data").toString("base64"));
    const post = target.load("src/app/api/admin/content-import/route.ts").POST;
    const send = async (data) => {
      const form = new FormData();
      form.set("file", new File([JSON.stringify(data)], "export.json", { type: "application/json" }));
      return post({ formData: async () => form });
    };
    assert.equal((await send(payload)).status, 200);
    assert.equal(targetDb.prepare("SELECT section_content FROM service_items WHERE slug = ?").get("transfer-example").section_content, record.section_content);
    assert.equal(readFileSync(path.join(targetUploads, "service-icon.png"), "utf8"), "image-data");
    const failing = { ...payload, configuration: { services: [record, { title: "Invalid service" }] }, assets: [{ filename: "service-icon.png", content: Buffer.from("changed").toString("base64") }] };
    assert.equal((await send(failing)).status, 400);
    assert.equal(readFileSync(path.join(targetUploads, "service-icon.png"), "utf8"), "image-data");
    enabled = false;
    const rejected = await send(payload);
    assert.equal(rejected.status, 400);
    assert.match(rejected.body.error, /Enable Services/);
    assert.equal(readFileSync(path.join(targetUploads, "service-icon.png"), "utf8"), "image-data");
    assert.equal((await get({ nextUrl: new URL("http://localhost/api/admin/content-export?content=services") })).status, 400);
    target.installedExtensions.length = 0;
    assert.match((await send(payload)).body.error, /Enable Services/);
    assert.equal(targetDb.prepare("SELECT COUNT(*) AS count FROM service_items WHERE slug = ?").get("transfer-example").count, 1);
  } finally { sourceDb.close(); targetDb.close(); rmSync(dir, { recursive: true, force: true }); }
});

test("a Core-only installation rejects legacy Services data before changing assets", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "core-transfer-"));
  const db = new DatabaseSync(":memory:");
  const load = createLoader({
    "@/lib/db": { db },
    "@/platform/extensions/installed": { installedExtensions: [] },
    "@/lib/uploads": { getUploadsDir: () => dir },
    "@/lib/features": { insightsAvailable: () => false },
    "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
  });
  try {
    load("src/lib/database/initialize.ts").initializeDatabase(db, []);
    writeFileSync(path.join(dir, "icon.png"), "original");
    const payload = { format: "conscept-content", version: 1, configuration: { services: [{ slug: "legacy", title: "Legacy" }] }, assets: [{ filename: "icon.png", content: Buffer.from("replacement").toString("base64") }] };
    const form = new FormData(); form.set("file", new File([JSON.stringify(payload)], "export.json"));
    const result = await load("src/app/api/admin/content-import/route.ts").POST({ formData: async () => form });
    assert.equal(result.status, 400);
    assert.match(result.body.error, /Enable Services/);
    assert.equal(readFileSync(path.join(dir, "icon.png"), "utf8"), "original");
    assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name = 'service_items'").get(), undefined);
  } finally { db.close(); rmSync(dir, { recursive: true, force: true }); }
});

test("Insights version-1 transfer preserves articles, category links and images", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "insight-transfer-"));
  const sourceUploads = path.join(dir, "source"); const targetUploads = path.join(dir, "target");
  mkdirSync(sourceUploads); mkdirSync(targetUploads);
  const sourceDb = new DatabaseSync(":memory:"); const targetDb = new DatabaseSync(":memory:");
  let enabled = true;
  function makeApp(db, uploadsDir) {
    const installedExtensions = [];
    const load = createLoader({ "@/lib/db": { db }, "@/platform/extensions/installed": { installedExtensions }, "@/lib/uploads": { getUploadsDir: () => uploadsDir }, "@/lib/features": { insightsAvailable: () => enabled, servicesAvailable: () => false }, "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } } });
    installedExtensions.push(load("src/modules/insights/extension.ts").insightsExtension);
    load("src/lib/database/initialize.ts").initializeDatabase(db, installedExtensions);
    return { load, installedExtensions };
  }
  try {
    const source = makeApp(sourceDb, sourceUploads); const target = makeApp(targetDb, targetUploads);
    sourceDb.prepare("INSERT INTO categories(name, description, position) VALUES (?, '', 99)").run("Transfer topic");
    const category = sourceDb.prepare("SELECT id FROM categories WHERE name = ?").get("Transfer topic").id;
    sourceDb.prepare("INSERT INTO category_legacy_names(name, category_id) VALUES (?, ?)").run("Transfer topic", category);
    sourceDb.prepare("INSERT INTO insights(slug,title,excerpt,body,published_at,category,cover_image,published) VALUES (?,?,?,?,?,?,?,?)").run("transfer-article", "Transfer article", "Excerpt", "Body", "2026-01-01", "Transfer topic", "/uploads/article.png", 0);
    writeFileSync(path.join(sourceUploads, "article.png"), "article-image");
    const get = source.load("src/app/api/admin/content-export/route.ts").GET;
    const response = await get({ nextUrl: new URL("http://localhost/api/admin/content-export?content=insights,categories&images=insights") });
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.ok(payload.insights.some((item) => item.slug === "transfer-article"));
    assert.equal(payload.assets.find((item) => item.filename === "article.png").content, Buffer.from("article-image").toString("base64"));
    const post = target.load("src/app/api/admin/content-import/route.ts").POST;
    const send = async (data) => { const form = new FormData(); form.set("file", new File([JSON.stringify(data)], "export.json")); return post({ formData: async () => form }); };
    assert.equal((await send(payload)).status, 200);
    assert.equal(targetDb.prepare("SELECT category FROM insights WHERE slug = ?").get("transfer-article").category, "Transfer topic");
    assert.ok(targetDb.prepare("SELECT 1 FROM insight_categories ic JOIN insights i ON i.id = ic.insight_id JOIN categories c ON c.id = ic.category_id WHERE i.slug = ? AND c.name = ?").get("transfer-article", "Transfer topic"));
    assert.equal(readFileSync(path.join(targetUploads, "article.png"), "utf8"), "article-image");
    const missingMedia = await send({ format: "conscept-content", version: 1, insights: [{ slug: "missing-media", title: "Missing media", cover_image: "/uploads/missing.png" }] });
    assert.equal(missingMedia.status, 200);
    assert.deepEqual(missingMedia.body.missingInsightMedia, ["missing.png"]);
    const broken = { ...payload, insights: [{ slug: "rollback-article", title: "Rollback", category: "Missing category" }], assets: [{ filename: "article.png", content: Buffer.from("changed").toString("base64") }] };
    assert.equal((await send(broken)).status, 400);
    assert.equal(targetDb.prepare("SELECT 1 FROM insights WHERE slug = ?").get("rollback-article"), undefined);
    assert.equal(readFileSync(path.join(targetUploads, "article.png"), "utf8"), "article-image");
    enabled = false;
    assert.match((await send(payload)).body.error, /Enable Insights/);
    assert.equal((await get({ nextUrl: new URL("http://localhost/api/admin/content-export?content=insights") })).status, 400);
    target.installedExtensions.length = 0;
    assert.match((await send(payload)).body.error, /Enable Insights/);
    assert.equal(targetDb.prepare("SELECT COUNT(*) AS n FROM insights WHERE slug = ?").get("transfer-article").n, 1);
  } finally { sourceDb.close(); targetDb.close(); rmSync(dir, { recursive: true, force: true }); }
});
