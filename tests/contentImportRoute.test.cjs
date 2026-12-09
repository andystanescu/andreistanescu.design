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
    load("src/lib/database/initialize.ts").initializeDatabase(db, [], false);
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
