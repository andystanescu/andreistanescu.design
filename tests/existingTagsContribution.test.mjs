import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readExistingTags } from "../src/lib/existingTagValues.ts";
import { insightTagValues } from "../src/modules/insights/existingTags.ts";

test("tag suggestions combine and deduplicate article and case-study tags", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE case_studies (tags TEXT); CREATE TABLE insights (tags TEXT); INSERT INTO case_studies VALUES ('design systems · Research'); INSERT INTO insights VALUES ('Design Systems, Strategy; Research');");
    const insights = { id: "insights", contractVersion: 1, isEnabled: () => true, existingTagValues: insightTagValues };
    assert.deepEqual(readExistingTags(db, [insights]), ["Design Systems", "Research", "Strategy"]);
  } finally { db.close(); }
});

test("disabled and absent Insights do not query its table and retain case-study tags", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE case_studies (tags TEXT); INSERT INTO case_studies VALUES ('Design · Research');");
    const insights = { id: "insights", contractVersion: 1, isEnabled: () => false, existingTagValues: insightTagValues };
    assert.deepEqual(readExistingTags(db, [insights]), ["Design", "Research"]);
    assert.deepEqual(readExistingTags(db, []), ["Design", "Research"]);
  } finally { db.close(); }
});
