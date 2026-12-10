import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { extensionHeroCollageItems } from "../src/platform/extensions/heroCollage.ts";
import { insightHeroCollageItems } from "../src/modules/insights/heroCollage.ts";

test("Insights contributes the first three published eligible articles, preferring thumbnails", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE insights (id INTEGER, slug TEXT, title TEXT, thumbnail_image TEXT, cover_image TEXT, published INTEGER, scheduled_at TEXT, position INTEGER)");
    const add = db.prepare("INSERT INTO insights VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
    add.run(1, "first", "First", "thumb", "cover", 1, "", 1);
    add.run(2, "scheduled", "Scheduled", "future", "", 1, "2030-01-01T00:00", 2);
    add.run(3, "second", "Second", "", "fallback", 1, "2020-01-01T00:00", 3);
    add.run(4, "draft", "Draft", "draft", "", 0, "", 4);
    add.run(5, "empty", "Empty", "", "", 1, "", 5);
    add.run(6, "fourth", "Fourth", "fourth", "", 1, "", 6);
    const contribution = { id: "insights", contractVersion: 1, isEnabled: () => true, heroCollageItems: insightHeroCollageItems };
    assert.deepEqual(extensionHeroCollageItems([contribution], db, "2026-01-01T00:00"), [
      { kind: "insight", slug: "first", title: "First", image: "thumb" },
      { kind: "insight", slug: "second", title: "Second", image: "fallback" },
    ]);
  } finally { db.close(); }
});

test("absent or disabled extensions never query an Insights table", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const disabled = { id: "insights", contractVersion: 1, isEnabled: () => false, heroCollageItems: insightHeroCollageItems };
    assert.deepEqual(extensionHeroCollageItems([], db, "2026-01-01T00:00"), []);
    assert.deepEqual(extensionHeroCollageItems([disabled], db, "2026-01-01T00:00"), []);
  } finally { db.close(); }
});
