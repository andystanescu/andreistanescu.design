import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { extensionSitemapPaths } from "../src/platform/extensions/sitemap.ts";
import { insightSitemapPaths } from "../src/modules/insights/sitemap.ts";
import { serviceSitemapPaths } from "../src/modules/services/sitemap.ts";

test("sitemap includes only available, published extension content", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`CREATE TABLE pages (slug TEXT, visible INTEGER, no_index INTEGER);
      INSERT INTO pages VALUES ('services', 1, 0), ('insights', 1, 0);
      CREATE TABLE categories (id INTEGER PRIMARY KEY);
      INSERT INTO categories VALUES (1), (2), (3);
      CREATE TABLE service_items (slug TEXT, category_id INTEGER, published INTEGER, service_enabled INTEGER);
      INSERT INTO service_items VALUES ('live service', 1, 1, 1), ('draft', 2, 0, 1), ('category-only', 3, 1, 0), ('orphan', NULL, 1, 1);
      CREATE TABLE insights (slug TEXT, published INTEGER, scheduled_at TEXT, no_index INTEGER);
      INSERT INTO insights VALUES ('live article', 1, '', 0), ('draft', 0, '', 0), ('future', 1, '2030-01-01T09:00', 0), ('past', 1, '2025-01-01T09:00', 0), ('private-search', 1, '', 1);`);
    let servicesOn = true; let insightsOn = true;
    const services = { id: "services", contractVersion: 1, isEnabled: () => servicesOn, sitemapPaths: serviceSitemapPaths };
    const insights = { id: "insights", contractVersion: 1, isEnabled: () => insightsOn, sitemapPaths: insightSitemapPaths };
    const list = (registered) => extensionSitemapPaths(db, registered, "2026-01-01T09:00");
    assert.deepEqual(list([services, insights]), ["/services", "/services/live%20service", "/insights", "/insights/live%20article", "/insights/past"]);
    servicesOn = false;
    assert.deepEqual(list([services, insights]), ["/insights", "/insights/live%20article", "/insights/past"]);
    insightsOn = false;
    assert.deepEqual(list([services, insights]), []);
    servicesOn = true;
    assert.deepEqual(list([services]), ["/services", "/services/live%20service"]);
    db.exec("UPDATE pages SET visible = 0 WHERE slug = 'services'");
    assert.deepEqual(list([services]), ["/services/live%20service"]);
    db.exec("UPDATE pages SET no_index = 1 WHERE slug = 'insights'");
    insightsOn = true;
    assert.deepEqual(list([insights]), ["/insights/live%20article", "/insights/past"]);
    assert.deepEqual(list([]), []);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM service_items").get().count, 4);
  } finally { db.close(); }
});
