import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { getCategoryListContribution } from "../src/platform/extensions/categoryList.ts";
import { getServiceCategoryListData } from "../src/modules/services/categoryListData.ts";
import { getCategoryEditorContributionFor } from "../src/platform/extensions/categoryEditor.ts";

test("category admin does not load or query unregistered or disabled extensions", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE categories(id INTEGER PRIMARY KEY, name TEXT, position INTEGER); INSERT INTO categories VALUES (1, 'First', 0), (2, 'Second', 1);");
    const categories = db.prepare("SELECT id, name FROM categories ORDER BY position").all();
    let calls = 0;
    const disabled = { id: "services", contractVersion: 1, isEnabled: () => false, categories: { admin: { loadList: async () => { calls++; return () => { getServiceCategoryListData(db); }; }, loadEditor: async () => { calls++; return () => { getServiceCategoryListData(db); }; } } } };
    assert.equal(await getCategoryListContribution(db, categories, false, []), undefined);
    assert.equal(await getCategoryListContribution(db, categories, false, [disabled]), undefined);
    assert.equal(await getCategoryEditorContributionFor(db, 1, []), undefined);
    assert.equal(await getCategoryEditorContributionFor(db, 1, [disabled]), undefined);
    assert.equal(calls, 0);
    assert.deepEqual(categories.map(({ name }) => name), ["First", "Second"]);
  } finally { db.close(); }
});

test("enabled Services supplies category status and editor without changing Core records", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE categories(id INTEGER PRIMARY KEY, name TEXT, position INTEGER); INSERT INTO categories VALUES (1, 'First', 0), (2, 'Second', 1); CREATE TABLE service_items(category_id INTEGER, slug TEXT, service_enabled INTEGER, published INTEGER, show_on_homepage INTEGER); INSERT INTO service_items VALUES (2, 'second', 1, 1, 1);");
    const categories = db.prepare("SELECT id, name FROM categories ORDER BY position").all();
    const services = { id: "services", contractVersion: 1, isEnabled: () => true, categories: { admin: { loadList: async () => (connection) => ({ title: "Categories & services", description: "", rows: Object.fromEntries(getServiceCategoryListData(connection).map((row) => [row.category_id, { detail: row.slug }])) }), loadEditor: async () => (connection, id) => ({ title: "Edit category & service", hasService: getServiceCategoryListData(connection).some((row) => row.category_id === id), controls: null }) } } };
    const result = await getCategoryListContribution(db, categories, true, [services]);
    assert.equal(result.rows[2].detail, "second");
    assert.equal(result.rows[1], undefined);
    assert.deepEqual(categories.map(({ name }) => name), ["First", "Second"]);
    assert.equal((await getCategoryEditorContributionFor(db, 2, [services])).hasService, true);
    assert.equal((await getCategoryEditorContributionFor(db, 1, [services])).hasService, false);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM service_items").get().n, 1);
  } finally { db.close(); }
});
