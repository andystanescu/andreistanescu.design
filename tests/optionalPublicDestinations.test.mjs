import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { homepageDestinationAvailable } from "../src/lib/features.ts";

test("homepage links respect independently disabled Services and Insights", () => {
  const previousDb = globalThis.__conscept_db;
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)");
  globalThis.__conscept_db = db;
  const services = process.env.SERVICES_ADDON_ENABLED;
  const insights = process.env.INSIGHTS_ADDON_ENABLED;
  try {
    process.env.SERVICES_ADDON_ENABLED = "false";
    process.env.INSIGHTS_ADDON_ENABLED = "true";
    for (const href of ["/services", "/services/design?from=home", "#services", "/#services"]) assert.equal(homepageDestinationAvailable(href), false, href);
    for (const href of ["/work", "/services-other", "/insights", "https://example.com/services"]) assert.equal(homepageDestinationAvailable(href), true, href);
    process.env.SERVICES_ADDON_ENABLED = "true";
    process.env.INSIGHTS_ADDON_ENABLED = "false";
    assert.equal(homepageDestinationAvailable("/services"), true);
    assert.equal(homepageDestinationAvailable("/insights/article"), false);
  } finally {
    globalThis.__conscept_db = previousDb;
    db.close();
    if (services === undefined) delete process.env.SERVICES_ADDON_ENABLED; else process.env.SERVICES_ADDON_ENABLED = services;
    if (insights === undefined) delete process.env.INSIGHTS_ADDON_ENABLED; else process.env.INSIGHTS_ADDON_ENABLED = insights;
  }
});
