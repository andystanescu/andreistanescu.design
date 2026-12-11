import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { dashboardContentLabels } from "../src/platform/extensions/dashboardContent.ts";
import { insightDashboardLabels } from "../src/modules/insights/dashboardContent.ts";
import { serviceDashboardLabels } from "../src/modules/services/dashboardContent.ts";

test("dashboard labels come from enabled extensions with their existing paths and edit links", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE insights (id INTEGER, slug TEXT, title TEXT); CREATE TABLE service_items (slug TEXT, title TEXT); INSERT INTO insights VALUES (7, 'article', 'Article'); INSERT INTO service_items VALUES ('design', 'Design');");
    const insights = { id: "insights", contractVersion: 1, isEnabled: () => true, dashboardContentLabels: insightDashboardLabels };
    const services = { id: "services", contractVersion: 1, isEnabled: () => true, dashboardContentLabels: serviceDashboardLabels };
    assert.deepEqual(dashboardContentLabels(db, [insights, services]), [
      { path: "/insights/article", title: "Article", editHref: "/admin/insights/7" },
      { path: "/services/design", title: "Design" },
    ]);
    assert.deepEqual(dashboardContentLabels(db, [services]).map((item) => item.title), ["Design"]);
    assert.deepEqual(dashboardContentLabels(db, [insights]).map((item) => item.title), ["Article"]);
  } finally { db.close(); }
});

test("absent and disabled contributions never query missing tables", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const insights = { id: "insights", contractVersion: 1, isEnabled: () => false, dashboardContentLabels: insightDashboardLabels };
    const services = { id: "services", contractVersion: 1, isEnabled: () => false, dashboardContentLabels: serviceDashboardLabels };
    assert.deepEqual(dashboardContentLabels(db, []), []);
    assert.deepEqual(dashboardContentLabels(db, [insights, services]), []);
    db.exec("CREATE TABLE insights (id INTEGER, slug TEXT, title TEXT); INSERT INTO insights VALUES (2, 'only', 'Only article');");
    assert.deepEqual(dashboardContentLabels(db, [{ ...insights, isEnabled: () => true }, services]).map((item) => item.title), ["Only article"]);
  } finally { db.close(); }
});
