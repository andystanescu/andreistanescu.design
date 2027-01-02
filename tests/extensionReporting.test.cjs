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
  const { readContentPerformance } = load("src/lib/contentPerformance.ts", { "./comparisonRules.ts": require("../src/lib/comparisonRules.ts"), "./highIntent.ts": require("../src/lib/highIntent.ts"), "./engagementOverview.ts": require("../src/lib/engagementOverview.ts"), "../platform/extensions/reporting.ts": { readReporting } });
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
  const overrides = { "../EngagementOverview/Trend": loadTrend(), "./JourneyFilterTags": { JourneyFilterTags: () => null }, "next/link": ({ children, ...props }) => React.createElement("a", props, children), "@/components/admin/AdminIcon/AdminIcon": { AdminIcon: () => null }, "@/components/EmptyState/EmptyState": emptyState, "@/platform/extensions/reportingLabels": labels, "./ContentPerformance.module.css": {}, "./VisitorJourneys.module.css": {}, "@/lib/journeyContext": { displayJourneyCountry: () => "United Kingdom" } };
  const { ContentPerformance } = load("src/components/admin/ContentPerformance/ContentPerformance.tsx", overrides);
  const { VisitorJourneys } = load("src/components/admin/VisitorJourneys/VisitorJourneys.tsx", overrides);
  const journey = { progress: { stage: "engaged", contacted: false, intentEligible: true, firstIntent: null, signals: [], enquiryAfterIntent: false }, access: [], source: "Direct", country: "GB", classification: "likely_human", measurementVersion: 2, engagement: "engaged", started: "2026-01-01 00:00:00", duration: 50, activeSeconds: 50, pageCount: 1, views: [{ page_key: "/services/design" }], actionCount: 1, contacted: false, pages: [{ page_key: "/services/design", title: "Design", content_type: "service", active_seconds: 50, max_depth: 80, chapter_count: 0, engagement_level: "engaged", eligible: null, attended: 0 }], actions: [{ page_key: "/services/design", detail: "evidence_open" }] };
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
      assert.match(journeys, /Meaningful engagement/);
      const renderStage = progress => renderToStaticMarkup(React.createElement(VisitorJourneys, {
        journeys: [{ ...journey, progress: { ...journey.progress, ...progress } }],
        total: 1, page: 1, pageSize: 10, range: "all", contentType: null, contentPage: 1, titles: {}, reporting,
      }));
      assert.match(renderStage({stage:"browsing"}), /General browsing/);
      const firstIntent = { signal: "cv_served", pageKey: "/services/design", at: "2026-01-01 00:00:10", visitNumber: 2 };
      const evidence = { firstIntent, signals: ["cv_served","contact_considered"] };
      const qualifiedJourney = renderStage({ ...evidence, stage: "high_intent" });
      assert.match(qualifiedJourney, />High intent</);
      assert.match(qualifiedJourney, /00:00:10 UTC/);
      assert.match(qualifiedJourney, /CV served .*Design .*Visit 2 to this page/);
      assert.match(qualifiedJourney, /Other qualifying signals .*Contact considered/);
      assert.equal(qualifiedJourney.match(/First high-intent signal/g).length,1);
      const enquiry = renderStage({ ...evidence, stage: "enquiry", contacted: true, enquiryAfterIntent: true });
      assert.match(enquiry, />Enquiry received</);
      assert.match(enquiry, /Enquiry followed/);
      assert.match(renderStage({stage:"enquiry",contacted:true}), /without a prior high-intent signal/);
      assert.match(renderStage({intentEligible:false}), /tracking was unavailable/);
      enabled = false;
    }
    assert.throws(() => registerReporting(db, [{ ...service, id: "other" }]), /already owned/);
    assert.throws(() => registerReporting(db, [{ ...service, analytics: { ...service.analytics, reporting: { ...metadata, contentType: "service'; DROP TABLE engagement_pages;--" } } }]), /Invalid reporting/);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM engagement_pages").get().n, 1);
  } finally { db.close(); }
});

function loadTrend() {
  return load("src/components/admin/EngagementOverview/Trend.tsx", { "./EngagementOverview.module.css": {} });
}

function loadDashboardReports() {
  const shared = { "./Trend": loadTrend(), "./EngagementOverview.module.css": { card: "card" } };
  const dependencies = {
    ...shared,
    "./DropOffPanel.module.css": {},
    "@/lib/sessionTiming": require("../src/lib/sessionTiming.ts"),
    "@/platform/extensions/reportingLabels": load("src/platform/extensions/reportingLabels.ts"),
    "./HighIntentPanel": load("src/components/admin/EngagementOverview/HighIntentPanel.tsx", {
      ...shared, "@/lib/highIntent": require("../src/lib/highIntent.ts"),
    }),
    "./CountingDetails": load("src/components/admin/EngagementOverview/CountingDetails.tsx", { "./CountingDetails.module.css": {} }),
    "../VisitorJourneys/VisitorJourneys": load("src/components/admin/VisitorJourneys/VisitorJourneys.tsx", {
      "./JourneyFilterTags": {}, "next/link": {}, "@/components/admin/AdminIcon/AdminIcon": {},
      "@/components/EmptyState/EmptyState": {}, "@/platform/extensions/reportingLabels": {},
      "./VisitorJourneys.module.css": {}, "@/lib/journeyContext": {},
    }),
  };
  const dropOff = load("src/components/admin/EngagementOverview/DropOffPanel.tsx", dependencies);
  const styles = { "./CvActivity.module.css": { panel: "panel", table: "table", reportTable: "reportTable" }, "./CountingDetails.module.css": {} };
  const reports = { ...dependencies, ...styles, "./DropOffPanel": dropOff,
    "./ReportTable": load("src/components/admin/EngagementOverview/ReportTable.tsx", styles) };
  reports["./IntentFindings"] = load("src/components/admin/EngagementOverview/IntentFindings.tsx", {
    ...reports, "@/lib/highIntent": require("../src/lib/highIntent.ts"), "next/link": require("next/link"),
  });
  const conversion = load("src/components/admin/EngagementOverview/ConversionPanel.tsx", reports);
  const acquisition = load("src/components/admin/EngagementOverview/AcquisitionPanel.tsx", reports);
  const insights = load("src/components/admin/EngagementOverview/ActionableInsights.tsx", {
    ...reports, "./ActionableInsights.module.css": {},
    "@/lib/comparisonRules": require("../src/lib/comparisonRules.ts"),
    "@/components/EmptyState/EmptyState": load("src/components/EmptyState/EmptyState.tsx", { "./EmptyState.module.css": {} }),
  });
  return { ...dropOff, ...conversion, ...acquisition, ...insights };
}

test("drop-off panel renders session-based rankings and suppresses small group rates independently", () => {
  const { DropOffPanel } = loadDashboardReports();
  const small = { completed: 1, withoutEnquiry: 1, active: 0, withoutEnquiryRate: null };
  const render = data => renderToStaticMarkup(React.createElement(DropOffPanel, {
    data, period: "Last 7 days", audience: "Uncertain", titles: { "/work/test": "Test project" },
    reporting: [{ indexPath: "/services", indexLabel: "Services" }],
  }));
  const html = render({
    highIntent: { completed: 20, withoutEnquiry: 6, active: 1, withoutEnquiryRate: 0.3 },
    contact: small, highIntentWithoutEnquiryReachingContact: 1,
    lastPages: [null, "/work/test", "/services", "/about", "/work", "/contact"].map(pageKey => ({ pageKey, sessions: 1 })),
    lastSignals: [{ signal: "case_unlock", sessions: 6 }],
  });
  for (const label of ["Uncertain", "Last 7 days", "30%", "1 completed session ·", "Page unavailable",
    "Test project", "Services", "Case study unlocked", "1 additional page", "How this is counted"]) {
    assert.ok(html.includes(label), label);
  }
  const empty = render({ highIntent: { ...small, withoutEnquiry: 0 }, contact: small, lastPages: [], lastSignals: [] });
  assert.doesNotMatch(empty, /Last page viewed|%|NaN/);
});

test("conversion panel uses the selected audience, first enquiry and recorded milestones", () => {
  const { ConversionPanel } = loadDashboardReports();
  const { readConversionAttribution } = require("../src/lib/conversionAttribution.ts");
  const db = new DatabaseSync(":memory:");
  try {
    require("../src/lib/database/migrations/0001-create-core.ts").createCoreSchema(db);
    require("../src/lib/database/migrations/0010-extension-engagement-rules.ts").createExtensionEngagementRules(db);
    require("../src/lib/database/migrations/0015-enquiry-quality.ts").addEnquiryQuality(db);
    require("../src/lib/database/migrations/0016-enquiry-attribution.ts").addEnquiryAttribution(db);
    const render = () => renderToStaticMarkup(React.createElement(ConversionPanel, {
      validation: require("../src/lib/intentEnquiryRates.ts").readIntentEnquiryRates(db, "7d", "uncertain", new Date("2026-01-10T12:00:00Z")),
      data: readConversionAttribution(db, "7d", "uncertain", new Date("2026-01-10T12:00:00Z")), period: "Last 7 days", audience: "Uncertain",
      titles: { "/insights/test": "Example article" }, reporting: [],
    }));
    assert.match(render(), /No eligible sessions/);
    for (const label of ["Signal validation", "Signal combinations", "Enquiry quality", "Review submissions"]) assert.ok(render().includes(label));
    db.exec("INSERT INTO engagement_sessions(session_id,actor_class,measurement_version,started_at) VALUES ('reader','uncertain',2,'2026-01-10 11:58:00')");
    assert.match(render(), /No eligible sessions led to an enquiry/);
    assert.doesNotMatch(render(), /Time to conversion/);
    const insert = db.prepare("INSERT INTO engagement_events(event_key,session_id,page_key,content_type,event_type,detail,value,created_at) VALUES(?, 'reader', ?, ?, ?, ?, ?, '2026-01-10 11:59:30')");
    insert.run("1", "/insights/test", "article", "page_view", "", 0);
    insert.run("2", "/insights/test", "article", "attention", "", 60);
    insert.run("3", "/insights/test", "article", "depth", "", 50);
    insert.run("4", "/about", "about", "action", "cv_served", 0);
    insert.run("5", "/contact", "contact", "action", "contact_submission", 0);
    const html = render();
    for (const label of ["Uncertain", "Last 7 days", "Conversion funnel", "Skipped ahead", "Conversion attribution",
      "First signal", "Last signal", "CV served", "Time to conversion", "1m 30s", "1m 0s", "Example article",
      "Content and high intent", "How this is counted", "Needs 20 eligible sessions"]) assert.ok(html.includes(label), label);
    assert.doesNotMatch(html, /NaN|undefined|Infinity/);
    for (let i = 0; i < 19; i++) db.prepare("INSERT INTO engagement_sessions(session_id,actor_class,measurement_version,started_at) VALUES (?,'uncertain',2,'2026-01-10 11:58:00')").run(String(i));
    assert.match(render(), />5%<\/strong>/);
    db.exec("INSERT INTO submissions(name,email,message,quality,engagement_event_key) VALUES('Private','hidden@example.org','Confidential','qualified','5')");
    db.exec("UPDATE engagement_sessions SET last_seen_at='2026-01-10 12:59:30' WHERE session_id='reader'");
    const later = require("../src/lib/intentEnquiryRates.ts").readIntentEnquiryRates(db, "7d", "uncertain", new Date("2026-01-10T13:00:00Z"));
    assert.equal(later.quality.total.qualified, 0);
    db.exec("UPDATE engagement_sessions SET last_seen_at='2026-01-10 11:59:30' WHERE session_id='reader'");
    const completed = renderToStaticMarkup(React.createElement(ConversionPanel, {
      validation: require("../src/lib/intentEnquiryRates.ts").readIntentEnquiryRates(db, "7d", "uncertain", new Date("2026-01-10T13:00:00Z")),
      data: readConversionAttribution(db, "7d", "uncertain", new Date("2026-01-10T13:00:00Z")),
      period: "Last 7 days", audience: "Uncertain", titles: {}, reporting: [],
    }));
    assert.match(completed, /data-label="Qualified">1<\/td>/);
    assert.doesNotMatch(completed, /hidden@example.org|Confidential/);
  } finally { db.close(); }
});

test("acquisition panel shows selected traffic, unavailable countries and independent sample thresholds", () => {
  const { AcquisitionPanel } = loadDashboardReports();
  const { readAcquisitionPerformance } = require("../src/lib/acquisitionPerformance.ts");
  const db = new DatabaseSync(":memory:");
  try {
    require("../src/lib/database/migrations/0001-create-core.ts").createCoreSchema(db);
    const render = () => renderToStaticMarkup(React.createElement(AcquisitionPanel, {
      data: readAcquisitionPerformance(db, "7d", "uncertain", new Date("2026-01-10T12:00:00Z")),
      period: "Last 7 days", audience: "Uncertain",
    }));
    assert.match(render(), /No sessions for this audience/);
    const visit = db.prepare(`INSERT INTO engagement_sessions(session_id,source,country,actor_class,measurement_version,started_at)
      VALUES(?,?,?,'uncertain',2,'2026-01-10 10:00:00')`);
    visit.run("first", "Google", "");
    assert.match(render(), /Country data is unavailable/);
    assert.doesNotMatch(render(), /%/);
    for (let i = 0; i < 19; i++) visit.run(String(i), "Google", "GB");
    const action = db.prepare(`INSERT INTO engagement_events(event_key,session_id,page_key,event_type,content_type,detail,created_at)
      VALUES(?, '0', '/work/test', 'action','case_study',?,'2026-01-10 11:00:00')`);
    for (const name of ["cv_served","case_unlock","contact_submission"]) action.run(name, name);
    const html = render();
    for (const label of ["Uncertain", "Last 7 days", "Search", "Google", "United Kingdom", "Country unavailable",
      "95%", "1 · 5%", "1 converted after intent · —", "How this is counted", 'data-label="CVs served"', 'data-label="Unlocks"']) {
      assert.ok(html.includes(label), label);
    }
    assert.equal((html.match(/<table /g) || []).length, 3);
    assert.doesNotMatch(html, /NaN|undefined|Infinity/);
  } finally { db.close(); }
});

test("dashboard trends distinguish change units, preserve gaps and hide unreliable comparisons", () => {
  const { Trend } = loadTrend();
  const data = {
    current: { sessions: 30, conversionRate: 0.2 },
    previous: { sessions: 20, conversionRate: 0.25 },
    changes: { countPercent: { sessions: 50 }, ratePoints: { conversionRate: -5 } },
    series: { interval: "day", current: [10, null, 20].map((sessions, start) =>
      ({ start, values: sessions === null ? null : { sessions, conversionRate: null } })) },
  };
  const render = (field, props = {}) => renderToStaticMarkup(React.createElement(Trend, { data, field, ...props }));
  assert.match(render("sessions"), /Up 50 percent from 20/);
  assert.match(render("conversionRate"), /Down 5 percentage points from 25%/);
  assert.equal(render("sessions").match(/<rect/g).length, 2);
  assert.equal(render("sessions", { actual: 29 }), "");
  data.changes = null;
  assert.equal(render("conversionRate"), "");
  assert.doesNotMatch(render("sessions"), /previous equivalent/);
  assert.equal(render("sessions", { compact: true }), "");
});

test("dashboard prioritises qualified observations with evidence and actions, and explains missing evidence", t => {
  const { ActionableInsights } = loadDashboardReports();
  const { readActionableInsights } = require("../src/lib/actionableInsights.ts");
  const { readAcquisitionPerformance } = require("../src/lib/acquisitionPerformance.ts");
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  require("../src/lib/database/migrations/0001-create-core.ts").createCoreSchema(db);
  require("../src/lib/database/migrations/0002-upgrade-legacy.ts").upgradeLegacyCore(db);
  const migration = require("../src/lib/database/migrations/0014-content-availability.ts");
  migration.createContentAvailability(db);
  migration.observeAvailability(db, migration.caseInventory);
  const now = new Date("2026-03-15T12:00:00Z");
  const read = (audience = "combined") => readActionableInsights(db, [], "7d", audience, now,
    readAcquisitionPerformance(db, "7d", audience, now));
  const render = report => renderToStaticMarkup(React.createElement(ActionableInsights, {
    report, audience: "Combined", period: "Last 7 days", reporting: [],
  }));
  assert.match(render(read()), /Actionable insights.*Waiting for the first session/);
  const empty = status => render({ findings: [], status });
  assert.match(empty({ reason: "small_sample", recent: 8, prior: 4 }), /Gathering evidence.*Current period.*8 of 20 sessions.*Previous period.*4 of 20 sessions/);
  assert.match(empty({ reason: "all_time" }), /Choose a comparison period/);
  assert.match(empty({ reason: "measurement_change" }), /Tracking methods differ/);
  assert.match(empty({ reason: "unverified_coverage" }), /Incomplete tracking coverage/);
  assert.match(empty({ reason: "insufficient_history", recent: 28, prior: 1 }), /Tracking started too recently.*28 sessions.*1 of 20 sessions/);
  assert.match(empty(null), /No significant opportunities identified/);
  for (const slug of ["a","b","c"]) db.prepare(
    "INSERT INTO case_studies(slug,title,eyebrow,description) VALUES(?,?,'','')"
  ).run(slug,"Project " + slug);
  db.exec("UPDATE content_availability SET observed_since='2025-01-01'");
  const session = db.prepare(`INSERT INTO engagement_sessions(session_id,source,actor_class,measurement_version,started_at,last_seen_at)
    VALUES(?,?,'likely_human',2,?,?)`);
  const page = db.prepare(`INSERT INTO engagement_pages(session_id,page_key,content_type,engagement_level)
    VALUES(?,?,'case_study',?)`);
  const event = db.prepare(`INSERT INTO engagement_events(event_key,session_id,page_key,event_type,detail,created_at)
    VALUES(?,?,?,?,?,?)`);
  for (let i=0; i<200; i++) {
    const id = String(i);
    const prior = i>=180;
    const time = new Date(now.getTime()-((prior ? 14 : 7)-i%7)*86400000).toISOString().slice(0,19).replace("T"," ");
    session.run(id,i<20 ? "LinkedIn" : "Direct",time,time);
    if (!prior) page.run(id,i<100 ? "/work/a" : i<140 ? "/work/b" : "/work/c",i<100 ? "visited" : "deep");
    if (i<20 || prior) {
      event.run(id+"cv",id,"/about","action","cv_served",time);
      event.run(id+"contact",id,"/contact","page_view","",time);
      if (prior) event.run(id+"form",id,"/contact","action","contact_submission",time);
    }
  }
  const findings = read();
  assert.deepEqual(findings.findings.map(x => x.rule),["contactDropOff","intentDropOff","weakEngagement","valuableSource"]);
  const html = render(findings);
  assert.match(html,/Combined · Last 7 days/);
  assert.match(html,/20 of 20 .*0 of 20/);
  assert.match(html,/100 of 100|0 of 100/);
  assert.match(html,/href="\/work\/a"/);
  assert.match(html,/Show 1 more.*LinkedIn/);
  assert.equal(html.match(/Suggested action/g).length,4);
  assert.equal(html.match(/>Evidence</g).length,4);
  assert.match(render(read("uncertain")), /Choose a different audience/);
  assert.doesNotMatch(html, /Gathering evidence|No significant opportunities/);
});
