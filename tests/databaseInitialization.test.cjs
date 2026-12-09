const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Load the real initializer and its TypeScript dependencies without starting
// the application or opening its persistent database.
const cache = new Map();
function load(file) {
  const filename = path.resolve(file);
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = { exports: {} };
  cache.set(filename, loaded);
  const source = fs.readFileSync(filename, "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const localRequire = (specifier) => {
    if (specifier.startsWith("@/")) return load(path.join(process.cwd(), "src", `${specifier.slice(2)}.ts`));
    if (specifier.startsWith(".")) return load(path.join(path.dirname(filename), `${specifier}.ts`));
    return require(specifier);
  };
  new Function("require", "module", "exports", js)(localRequire, loaded, loaded.exports);
  return loaded.exports;
}
const { initializeDatabase } = load("src/lib/database/initialize.ts");

test("fresh initialization records core migrations and remains repeatable", () => {
  const db = new DatabaseSync(":memory:");
  initializeDatabase(db, [], false);
  assert.deepEqual(db.prepare("SELECT version FROM core_schema_migrations ORDER BY version").all().map((row) => row.version), [1, 2, 3, 4]);
  db.prepare("UPDATE homepage_sections SET headline = ? WHERE key = 'hero'").run("My saved headline");
  initializeDatabase(db, [], false);
  assert.equal(db.prepare("SELECT headline FROM homepage_sections WHERE key = 'hero'").get().headline, "My saved headline");
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM core_schema_migrations").get().count, 4);
  db.close();
});

test("existing unversioned database upgrades without replacing saved content", () => {
  const db = new DatabaseSync(":memory:");
  initializeDatabase(db, [], false);
  db.prepare("UPDATE case_studies SET title = ? WHERE id = 1").run("Existing project");
  db.exec("DROP TABLE core_schema_migrations; ALTER TABLE case_studies DROP COLUMN company_name;");
  initializeDatabase(db, [], false);
  assert.equal(db.prepare("SELECT title FROM case_studies WHERE id = 1").get().title, "Existing project");
  assert.ok(db.prepare("PRAGMA table_info(case_studies)").all().some((column) => column.name === "company_name"));
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM core_schema_migrations").get().count, 4);
  db.close();
});

test("extension hooks run in order even when an extension is enabled later", () => {
  const db = new DatabaseSync(":memory:");
  const calls = [];
  let enabled = false;
  const extension = { id: "example", contractVersion: 1, isEnabled: () => enabled, migrations: Object.fromEntries(["preSchema", "schema", "afterCoreSchema", "beforeCategories", "afterCategories"].map((stage) => [stage, () => calls.push(stage)])) };
  initializeDatabase(db, [extension], false);
  assert.deepEqual(calls, []);
  enabled = true;
  initializeDatabase(db, [extension], false);
  assert.deepEqual(calls, ["preSchema", "schema", "afterCoreSchema", "beforeCategories", "afterCategories"]);
  db.close();
});

test("real Services and Insights initialize together and after a core-only start", () => {
  const { servicesExtension } = load("src/modules/services/extension.ts");
  const { insightsExtension } = load("src/modules/insights/extension.ts");
  const extensions = [servicesExtension, insightsExtension];
  const db = new DatabaseSync(":memory:");
  const previousServices = process.env.SERVICES_ADDON_ENABLED;
  const previousInsights = process.env.INSIGHTS_ADDON_ENABLED;
  try {
    process.env.SERVICES_ADDON_ENABLED = "false";
    process.env.INSIGHTS_ADDON_ENABLED = "false";
    initializeDatabase(db, extensions, false);
    db.prepare("UPDATE homepage_sections SET headline = ? WHERE key = 'hero'").run("Saved before installing extensions");
    process.env.SERVICES_ADDON_ENABLED = "true";
    process.env.INSIGHTS_ADDON_ENABLED = "true";
    initializeDatabase(db, extensions, true);
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'service_items'").get());
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'insights'").get());
    assert.equal(db.prepare("SELECT headline FROM homepage_sections WHERE key = 'hero'").get().headline, "Saved before installing extensions");
    initializeDatabase(db, extensions, true);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM core_schema_migrations").get().count, 4);
  } finally {
    if (previousServices === undefined) delete process.env.SERVICES_ADDON_ENABLED; else process.env.SERVICES_ADDON_ENABLED = previousServices;
    if (previousInsights === undefined) delete process.env.INSIGHTS_ADDON_ENABLED; else process.env.INSIGHTS_ADDON_ENABLED = previousInsights;
    db.close();
  }
});

test("failed initialization rolls back schema and migration markers", () => {
  const db = new DatabaseSync(":memory:");
  const extension = { id: "broken", contractVersion: 1, isEnabled: () => true, migrations: { afterCoreSchema: () => { throw new Error("failed extension"); } } };
  assert.throws(() => initializeDatabase(db, [extension], false), /failed extension/);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name='core_schema_migrations'").get().count, 0);
  initializeDatabase(db, [], false);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM core_schema_migrations").get().count, 4);
  db.close();
});
