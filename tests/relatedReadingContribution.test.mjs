import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { extensionRelatedReadingOptions, findExtensionRelatedReading } from "../src/platform/extensions/relatedReading.ts";
import { listRelatedArticles, findRelatedArticle } from "../src/modules/insights/relatedReading.ts";
import { getRelatedReadingReferences } from "../src/lib/interactiveBlocks.ts";

test("related articles return only eligible published content in editorial order", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE insights (id INTEGER, slug TEXT, title TEXT, body TEXT, thumbnail_image TEXT, published INTEGER, scheduled_at TEXT, position INTEGER)");
    const add = db.prepare("INSERT INTO insights VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    add.run(1, "first", "First", "Body", "image", 1, "", 1);
    add.run(2, "draft", "Draft", "Body", "", 0, "", 2);
    add.run(3, "future", "Future", "Body", "", 1, "2030-01-01T00:00", 3);
    const provider = { id: "insights", contractVersion: 1, isEnabled: () => true, relatedReading: { contentType: "article", list: listRelatedArticles, find: findRelatedArticle } };
    const now = "2026-01-01T00:00";
    assert.deepEqual(extensionRelatedReadingOptions([provider], db, now).map((item) => item.slug), ["first"]);
    assert.equal(findExtensionRelatedReading([provider], db, "first", now)?.thumbnail_image, "image");
    assert.equal(findExtensionRelatedReading([provider], db, "future", now), undefined);
    assert.equal(findExtensionRelatedReading([provider], db, "draft", now), undefined);
  } finally { db.close(); }
});

test("unavailable Insights preserves saved references and never queries missing tables", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const html = '<aside data-related-insight="first" data-content-type="article"></aside>';
    const reference = getRelatedReadingReferences(html)[0];
    let enabled = false;
    const provider = { id: "insights", contractVersion: 1, isEnabled: () => enabled, relatedReading: { contentType: "article", list: listRelatedArticles, find: findRelatedArticle } };
    const now = "2026-01-01T00:00";
    assert.deepEqual(extensionRelatedReadingOptions([], db, now), []);
    assert.equal(findExtensionRelatedReading([provider], db, reference.slug, now), undefined);
    assert.deepEqual(getRelatedReadingReferences(html), [reference]);
    db.exec("CREATE TABLE insights (id INTEGER, slug TEXT, title TEXT, body TEXT, thumbnail_image TEXT, published INTEGER, scheduled_at TEXT, position INTEGER)");
    db.prepare("INSERT INTO insights VALUES (1, 'first', 'Restored', 'Body', '', 1, '', 1)").run();
    enabled = true;
    assert.equal(findExtensionRelatedReading([provider], db, reference.slug, now)?.title, "Restored");
  } finally { db.close(); }
});
