import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { extensionPreferenceEnabled } from "../src/platform/extensions/preferences.ts";

test("extension preferences default to enabled and follow committed or rolled-back settings", () => {
  const db = new DatabaseSync(":memory:");
  const previous = globalThis.__conscept_db;
  globalThis.__conscept_db = db;
  try {
    assert.equal(extensionPreferenceEnabled("insights"), true);
    db.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)");
    db.prepare("INSERT INTO settings VALUES (?, ?)").run("extension_enabled_insights", "0");
    assert.equal(extensionPreferenceEnabled("insights"), false);
    assert.equal(extensionPreferenceEnabled("services"), true);
    db.exec("BEGIN; UPDATE settings SET value='1' WHERE key='extension_enabled_insights'");
    assert.equal(extensionPreferenceEnabled("insights"), true);
    db.exec("ROLLBACK");
    assert.equal(extensionPreferenceEnabled("insights"), false);
  } finally { globalThis.__conscept_db = previous; db.close(); }
});
