import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { getCategoryListContribution } from "../src/platform/extensions/categoryList.ts";
import { getServiceCategoryListData } from "../src/modules/services/categoryListData.ts";

test("category list does not query unregistered or disabled extensions", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE categories(id INTEGER PRIMARY KEY, name TEXT, position INTEGER); INSERT INTO categories VALUES (1, 'First', 0), (2, 'Second', 1);");
    const categories = db.prepare("SELECT id, name FROM categories ORDER BY position").all();
    let calls = 0;
    const providers = { services: () => { calls++; getServiceCategoryListData(db); return { title: "Services", description: "", rows: {} }; } };
    assert.equal(getCategoryListContribution(db, categories, false, [], providers), undefined);
    assert.equal(getCategoryListContribution(db, categories, false, [{ id: "services", contractVersion: 1, isEnabled: () => false }], providers), undefined);
    assert.equal(calls, 0);
    assert.deepEqual(categories.map(({ name }) => name), ["First", "Second"]);
  } finally { db.close(); }
});

test("enabled Services supplies category status without changing Core records", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE categories(id INTEGER PRIMARY KEY, name TEXT, position INTEGER); INSERT INTO categories VALUES (1, 'First', 0), (2, 'Second', 1); CREATE TABLE service_items(category_id INTEGER, slug TEXT, service_enabled INTEGER, published INTEGER, show_on_homepage INTEGER); INSERT INTO service_items VALUES (2, 'second', 1, 1, 1);");
    const categories = db.prepare("SELECT id, name FROM categories ORDER BY position").all();
    const providers = { services: (connection) => ({ title: "Categories & services", description: "", rows: Object.fromEntries(getServiceCategoryListData(connection).map((row) => [row.category_id, { detail: row.slug }])) }) };
    const result = getCategoryListContribution(db, categories, true, [{ id: "services", contractVersion: 1, isEnabled: () => true }], providers);
    assert.equal(result.rows[2].detail, "second");
    assert.equal(result.rows[1], undefined);
    assert.deepEqual(categories.map(({ name }) => name), ["First", "Second"]);
  } finally { db.close(); }
});
