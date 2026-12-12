const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { DatabaseSync } = require("node:sqlite");

test("extension switch disables and enables an installed extension without removing content", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT); CREATE TABLE content (title TEXT); INSERT INTO content VALUES ('Saved');");
  let failMigration = false;
  const extension = { id: "example", listing: { name: "Example", description: "Example extension" }, isEnabled: () => db.prepare("SELECT value FROM settings WHERE key = ?").get("extension_enabled_example")?.value !== "0" };
  const dependencies = {
    "@/lib/db": { db },
    "@/lib/relativeRedirect": { relativeRedirect: (url) => url },
    "@/platform/extensions/installed": { installedExtensions: [extension] },
    "@/lib/database/initialize": { initializeDatabase: (_db, _extensions, before) => { db.exec("BEGIN"); try { before(); if (failMigration) throw new Error("migration failure"); db.exec("COMMIT"); } catch (error) { db.exec("ROLLBACK"); throw error; } } },
  };
  const code = ts.transpileModule(fs.readFileSync("src/app/api/admin/extensions/route.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", code)((name) => dependencies[name] ?? require(name), loaded, loaded.exports);
  async function submit(checked) {
    const form = new FormData();
    form.append("id", "example"); form.append("enabled", "0");
    if (checked) form.append("enabledSwitch", "1");
    return loaded.exports.POST(new Request("http://localhost/api/admin/extensions", { method: "POST", body: form }));
  }
  try {
    assert.match(await submit(false), /saved=1/);
    assert.equal(extension.isEnabled(), false);
    const getChange = () => db.prepare("SELECT value FROM settings WHERE key = ?").get("extension_last_change_example").value;
    const disabledChange = getChange();
    assert.equal(JSON.parse(disabledChange).action, "disabled");
    assert.ok(Number.isFinite(Date.parse(JSON.parse(disabledChange).at)));
    await submit(false);
    assert.equal(getChange(), disabledChange);
    failMigration = true;
    assert.match(await submit(true), /error=/);
    assert.equal(extension.isEnabled(), false);
    assert.equal(getChange(), disabledChange);
    failMigration = false;
    assert.match(await submit(true), /saved=1/);
    assert.equal(extension.isEnabled(), true);
    assert.equal(JSON.parse(getChange()).action, "enabled");
    assert.equal(db.prepare("SELECT title FROM content").get().title, "Saved");
  } finally { db.close(); }
});
