import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyPath, extensionActionFor } from "../src/components/EngagementTracker/pathClassification.ts";
import { activeAnalytics } from "../src/platform/extensions/analytics.ts";
import { createExtensionRegistry } from "../src/platform/extensions/contract.ts";
import { readContentPerformance } from "../src/lib/contentPerformance.ts";
import { DatabaseSync } from "node:sqlite";
import { createExtensionReporting } from "../src/lib/database/migrations/0011-extension-reporting.ts";

test("Services supplies tracking classification only while enabled", () => {
  let enabled = true;
  const analytics = { pathPrefix: "/services", indexType: "services_index", detailType: "service", action: { attribute: "data-service-evidence", detail: "evidence_open" } };
  const service = { id: "services", contractVersion: 1, isEnabled: () => enabled, analytics };
  const registry = createExtensionRegistry([service]);
  assert.deepEqual(classifyPath("/services", activeAnalytics(registry)), { contentType: "services_index", contentId: "" });
  assert.deepEqual(classifyPath("/services/design", activeAnalytics(registry)), { contentType: "service", contentId: "design" });
  assert.equal(activeAnalytics(registry)[0].action.detail, "evidence_open");
  const evidence = { closest: (selector) => selector === "[data-service-evidence]" ? {} : null };
  assert.equal(extensionActionFor("service", evidence, activeAnalytics(registry)), "evidence_open");
  assert.equal(extensionActionFor("article", evidence, activeAnalytics(registry)), undefined);
  assert.equal(classifyPath("/services-other", activeAnalytics(registry)).contentType, "page");
  enabled = false;
  assert.equal(extensionActionFor("service", evidence, activeAnalytics(registry)), undefined);
  assert.equal(classifyPath("/services/design", activeAnalytics(registry)).contentType, "page");
  assert.equal(classifyPath("/services/design", activeAnalytics([])).contentType, "page");
  assert.throws(() => createExtensionRegistry([{ ...service, analytics: { ...analytics, action: { attribute: 'data-x] a', detail: 'evidence_open' } } }]), /Invalid analytics/);
});

test("historical service engagement and evidence remain readable without extension code", () => {
  const db = new DatabaseSync(":memory:");
  try {
    createExtensionReporting(db);
    db.exec(`CREATE TABLE engagement_sessions (session_id TEXT, actor_class TEXT, started_at TEXT, measurement_version INTEGER);
      CREATE TABLE engagement_pages (id INTEGER PRIMARY KEY, session_id TEXT, page_key TEXT, title TEXT, content_type TEXT, content_id TEXT, active_seconds INTEGER, max_depth INTEGER, engagement_level TEXT, last_seen_at TEXT);
      CREATE TABLE engagement_events (id INTEGER PRIMARY KEY, session_id TEXT, page_key TEXT, event_type TEXT, detail TEXT, value INTEGER DEFAULT 0, content_type TEXT DEFAULT 'page', created_at TEXT DEFAULT (datetime('now')));
      INSERT INTO engagement_sessions VALUES ('a','likely_human',datetime('now'),2);
      INSERT INTO engagement_pages VALUES (1,'a','/services/design','Design','service','design',50,80,'engaged',datetime('now'));
      INSERT INTO engagement_events(id,session_id,page_key,event_type,detail,value) VALUES (1,'a','/services/design','page_view','',0), (2,'a','/services/design','action','evidence_open',0);`);
    const item = readContentPerformance(db, "all").groups.find(({ group }) => group === "service").items[0];
    assert.equal(item.sessions, 1);
    assert.equal(item.evidenceOpened, 1);
    assert.equal(item.pageKey, "/services/design");
  } finally { db.close(); }
});
