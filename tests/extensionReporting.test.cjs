const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const fs = require("node:fs");
const ts = require("typescript");

function load(path, overrides = {}) {
  const js = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", js)((name) => Object.hasOwn(overrides, name) ? overrides[name] : require(name), loaded, loaded.exports);
  return loaded.exports;
}

test("service reporting metadata survives disablement and removal in both dashboard panels", () => {
  const db = new DatabaseSync(":memory:");
  const { createExtensionReporting } = load("src/lib/database/migrations/0011-extension-reporting.ts");
  const { registerReporting, readReporting } = load("src/platform/extensions/reporting.ts");
  const labels = load("src/platform/extensions/reportingLabels.ts");
  const { readContentPerformance } = load("src/lib/contentPerformance.ts", { "./highIntent.ts": require("../src/lib/highIntent.ts"), "./engagementOverview.ts": require("../src/lib/engagementOverview.ts"), "../platform/extensions/reporting.ts": { readReporting } });
  createExtensionReporting(db);
  db.exec(`CREATE TABLE engagement_sessions (session_id TEXT, actor_class TEXT, started_at TEXT, measurement_version INTEGER);
    CREATE TABLE engagement_pages (id INTEGER PRIMARY KEY, session_id TEXT, page_key TEXT, title TEXT, content_type TEXT, content_id TEXT, active_seconds INTEGER, max_depth INTEGER, engagement_level TEXT, last_seen_at TEXT);
    CREATE TABLE engagement_events (id INTEGER PRIMARY KEY, session_id TEXT, page_key TEXT, event_type TEXT, detail TEXT, value INTEGER DEFAULT 0, content_type TEXT DEFAULT 'page', created_at TEXT DEFAULT (datetime('now')));
    INSERT INTO engagement_sessions VALUES ('a','likely_human',datetime('now'),2);
    INSERT INTO engagement_pages VALUES (1,'a','/services/design','Design','service','design',50,80,'engaged',datetime('now'));
    INSERT INTO engagement_events(id,session_id,page_key,event_type,detail,value) VALUES (1,'a','/services/design','page_view','',0), (2,'a','/services/design','action','evidence_open',0);`);
  const metadata = readReporting(db)[0];
  let enabled = true;
  const service = { id: "services", isEnabled: () => enabled, analytics: { detailType: "service", action: { detail: "evidence_open" }, reporting: metadata } };
  const emptyState = load("src/components/EmptyState/EmptyState.tsx", { "./EmptyState.module.css": {} });
  const overrides = { "next/link": ({ children, ...props }) => React.createElement("a", props, children), "@/components/admin/AdminIcon/AdminIcon": { AdminIcon: () => null }, "@/components/EmptyState/EmptyState": emptyState, "@/platform/extensions/reportingLabels": labels, "./ContentPerformance.module.css": {}, "./VisitorJourneys.module.css": {}, "@/lib/journeyContext": { displayJourneyCountry: () => "United Kingdom" } };
  const { ContentPerformance } = load("src/components/admin/ContentPerformance/ContentPerformance.tsx", overrides);
  const { VisitorJourneys } = load("src/components/admin/VisitorJourneys/VisitorJourneys.tsx", overrides);
  const journey = { access: [], source: "Direct", country: "GB", classification: "likely_human", measurementVersion: 2, engagement: "engaged", started: "2026-01-01 00:00:00", duration: 50, activeSeconds: 50, pageCount: 1, views: [{ page_key: "/services/design" }], actionCount: 1, contacted: false, pages: [{ page_key: "/services/design", title: "Design", content_type: "service", active_seconds: 50, max_depth: 80, chapter_count: 0, engagement_level: "engaged", eligible: null, attended: 0 }], actions: [{ page_key: "/services/design", detail: "evidence_open" }] };
  try {
    for (const installed of [[service], [service], []]) {
      registerReporting(db, installed);
      const reporting = readReporting(db);
      const data = readContentPerformance(db, "all");
      assert.equal(data.groups.find((group) => group.group === "service").items[0].evidenceOpened, 1);
      const performance = renderToStaticMarkup(React.createElement(ContentPerformance, { data, range: "all", titles: {}, editLinks: {}, journeyPage: 1, reporting }));
      assert.match(performance, /Services/);
      assert.match(performance, /Supporting evidence selected/);
      assert.match(performance, /High intent<\/span><span>Contribution rate/);
      assert.match(performance, /Insufficient data .*1 of 20 eligible sessions/);
      for (const label of ["Consumption", "Direct intent", "Assisted intent", "Direct enquiries", "Assisted enquiries", "Direct CV downloads", "Assisted CV downloads"]) {
        assert.ok(performance.includes(label), label);
      }
      const item = data.groups.find(group => group.group === "service").items[0];
      Object.assign(item, { sessions: 20, eligibleViews: 20, highIntentSessions: 9, intentDirect: 2, intentAssisted: 3, intentContributionRate: 0.25 });
      const qualified = renderToStaticMarkup(React.createElement(ContentPerformance, { data, range: "all", titles: {}, editLinks: {}, journeyPage: 1, reporting }));
      assert.equal(qualified.match(/<strong>25%<\/strong><small>5 of 20 eligible sessions/g)?.length, 2);
      assert.match(qualified, /High-intent sessions<\/span><strong>9<\/strong>/);
      const journeys = renderToStaticMarkup(React.createElement(VisitorJourneys, { journeys: [journey], total: 1, page: 1, pageSize: 10, range: "all", contentType: null, contentPage: 1, titles: {}, reporting }));
      assert.match(journeys, /Service/);
      assert.match(journeys, /Evidence selected/);
      enabled = false;
    }
    assert.throws(() => registerReporting(db, [{ ...service, id: "other" }]), /already owned/);
    assert.throws(() => registerReporting(db, [{ ...service, analytics: { ...service.analytics, reporting: { ...metadata, contentType: "service'; DROP TABLE engagement_pages;--" } } }]), /Invalid reporting/);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM engagement_pages").get().n, 1);
  } finally { db.close(); }
});
