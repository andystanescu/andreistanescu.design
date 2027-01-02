const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const preferenceDb = new DatabaseSync(":memory:");
preferenceDb.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)");
globalThis.__conscept_db = preferenceDb;

// Load the real initializer and its TypeScript dependencies without starting
// the application or opening its persistent database.
const cache = new Map();
function load(file) {
  const filename = path.resolve(file);
  if (cache.has(filename)) return cache.get(filename).exports;
  const loaded = { exports: {} };
  cache.set(filename, loaded);
  const source = fs.readFileSync(filename, "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const localRequire = (specifier) => {
    if (specifier.startsWith("@/")) return load(path.join(process.cwd(), "src", `${specifier.slice(2)}.ts`));
    if (specifier.startsWith(".")) return load(path.join(path.dirname(filename), specifier.endsWith(".ts") ? specifier : `${specifier}.ts`));
    return require(specifier);
  };
  new Function("require", "module", "exports", js)(localRequire, loaded, loaded.exports);
  return loaded.exports;
}
const { initializeDatabase } = load("src/lib/database/initialize.ts");

test("enquiry review preserves existing submissions and is independent of notification delivery", t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const { classifyEnquiry } = load("src/lib/enquiryQuality.ts");
  load("src/lib/database/migrations/0001-create-core.ts").createCoreSchema(db);
  db.exec(`INSERT INTO submissions(name,email,message,emailed,blocked)
    VALUES ('A','a@example.org','Existing',1,0), ('B','b@example.org','Failed',0,0),
      ('C','c@example.org','Blocked',0,1)`);
  initializeDatabase(db, []);
  const read = id => db.prepare("SELECT * FROM submissions WHERE id=?").get(id);
  const original = read(1);
  assert.equal(original.quality, null);
  for (const quality of ["relevant", "irrelevant", "qualified", "converted"]) {
    assert.equal(classifyEnquiry(db, 1, quality), true);
    assert.deepEqual({ ...read(1) }, { ...original, quality });
  }
  for (const invalid of [null, "spam", "constructor", 1]) assert.equal(classifyEnquiry(db, 1, invalid), false);
  assert.equal(read(1).quality, "converted");
  assert.equal(classifyEnquiry(db, 2, "qualified"), true);
  db.exec("UPDATE submissions SET emailed=1 WHERE id=2");
  initializeDatabase(db, []);
  assert.equal(read(2).quality, "qualified");
  assert.equal(classifyEnquiry(db, 1, ""), true);
  assert.equal(read(1).quality, null);
  assert.equal(classifyEnquiry(db, 3, "irrelevant"), false);
  assert.equal(read(3).quality, null);
  assert.equal(classifyEnquiry(db, 999, "qualified"), false);
  db.exec("UPDATE submissions SET blocked=0 WHERE id=3");
  assert.equal(classifyEnquiry(db, 3, "relevant"), true);
});

test("fresh initialization records core migrations and remains repeatable", () => {
  const db = new DatabaseSync(":memory:");
  initializeDatabase(db, []);
  assert.deepEqual(db.prepare("SELECT version FROM core_schema_migrations ORDER BY version").all().map((row) => row.version), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  db.prepare("UPDATE homepage_sections SET headline = ? WHERE key = 'hero'").run("My saved headline");
  initializeDatabase(db, []);
  assert.equal(db.prepare("SELECT headline FROM homepage_sections WHERE key = 'hero'").get().headline, "My saved headline");
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM core_schema_migrations").get().count, 16);
  db.close();
});

test("existing unversioned database upgrades without replacing saved content", () => {
  const db = new DatabaseSync(":memory:");
  initializeDatabase(db, []);
  db.prepare("INSERT INTO case_studies (slug, eyebrow, title, description) VALUES (?, ?, ?, ?)").run("existing", "", "Existing project", "Existing description");
  db.exec("DROP TABLE core_schema_migrations; ALTER TABLE case_studies DROP COLUMN company_name;");
  initializeDatabase(db, []);
  assert.equal(db.prepare("SELECT title FROM case_studies WHERE id = 1").get().title, "Existing project");
  assert.ok(db.prepare("PRAGMA table_info(case_studies)").all().some((column) => column.name === "company_name"));
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM core_schema_migrations").get().count, 16);
  db.close();
});

test("extension hooks run in order even when an extension is enabled later", () => {
  const db = new DatabaseSync(":memory:");
  const calls = [];
  let enabled = false;
  const extension = { id: "example", contractVersion: 1, isEnabled: () => enabled, migrations: Object.fromEntries(["preSchema", "schema", "afterCoreSchema", "beforeCategories", "afterStarterContent", "afterCategories"].map((stage) => [stage, () => calls.push(stage)])) };
  initializeDatabase(db, [extension]);
  assert.deepEqual(calls, []);
  enabled = true;
  initializeDatabase(db, [extension]);
  assert.deepEqual(calls, ["preSchema", "schema", "afterCoreSchema", "beforeCategories", "afterStarterContent", "afterCategories"]);
  db.close();
});

test("real Services and Insights initialize together and after a core-only start", () => {
  const { servicesExtension } = load("src/modules/services/extension.ts");
  const { insightsExtension } = load("src/modules/insights/extension.ts");
  const extensions = [servicesExtension, insightsExtension];
  assert.deepEqual(servicesExtension.homepageDestinations, { routePrefixes: ["/services"], anchors: ["services"] });
  assert.deepEqual(insightsExtension.homepageDestinations, { routePrefixes: ["/insights"] });
  const db = new DatabaseSync(":memory:");
  const previousServices = process.env.SERVICES_ADDON_ENABLED;
  const previousInsights = process.env.INSIGHTS_ADDON_ENABLED;
  try {
    process.env.SERVICES_ADDON_ENABLED = "false";
    process.env.INSIGHTS_ADDON_ENABLED = "false";
    initializeDatabase(db, extensions);
    db.prepare("UPDATE homepage_sections SET headline = ? WHERE key = 'hero'").run("Saved before installing extensions");
    process.env.SERVICES_ADDON_ENABLED = "true";
    process.env.INSIGHTS_ADDON_ENABLED = "true";
    initializeDatabase(db, extensions);
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'service_items'").get());
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'insights'").get());
    for (const table of ["case_studies", "service_items", "insights"]) assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n, 0);
    assert.equal(db.prepare("SELECT headline FROM homepage_sections WHERE key = 'hero'").get().headline, "Saved before installing extensions");
    initializeDatabase(db, extensions);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM core_schema_migrations").get().count, 16);
  } finally {
    if (previousServices === undefined) delete process.env.SERVICES_ADDON_ENABLED; else process.env.SERVICES_ADDON_ENABLED = previousServices;
    if (previousInsights === undefined) delete process.env.INSIGHTS_ADDON_ENABLED; else process.env.INSIGHTS_ADDON_ENABLED = previousInsights;
    db.close();
  }
});

test("Insights defaults belong to the extension and preserve content across removal and reinstall", () => {
  const { insightsExtension } = load("src/modules/insights/extension.ts");
  const { extensionPageAvailable } = load("src/platform/extensions/navigation.ts");
  const { homepageDestinationAvailable } = load("src/platform/extensions/homepageDestinations.ts");
  const insights = { ...insightsExtension, isEnabled: () => true };
  const db = new DatabaseSync(":memory:");
  try {
    initializeDatabase(db, []);
    assert.equal(db.prepare("SELECT 1 FROM pages WHERE slug='insights'").get(), undefined);
    db.prepare("UPDATE homepage_sections SET cta_secondary_label='My link', cta_secondary_href='/contact' WHERE key='hero'").run();
    initializeDatabase(db, [insights]);
    assert.ok(db.prepare("SELECT 1 FROM pages WHERE slug='insights'").get());
    assert.equal(db.prepare("SELECT cta_secondary_href FROM homepage_sections WHERE key='hero'").get().cta_secondary_href, "/contact");
    db.prepare("UPDATE pages SET title='My articles', show_in_nav=0 WHERE slug='insights'").run();
    db.prepare("UPDATE homepage_sections SET headline='My writing' WHERE key='latest_insights'").run();
    db.prepare("INSERT INTO insights (slug,title,excerpt,published_at) VALUES ('saved','Saved','Excerpt','2026-01-01')").run();
    initializeDatabase(db, []);
    assert.equal(extensionPageAvailable(db, [], "insights"), false);
    assert.equal(homepageDestinationAvailable("/insights", [], db), false);
    initializeDatabase(db, [insights]);
    assert.equal(db.prepare("SELECT title FROM pages WHERE slug='insights'").get().title, "My articles");
    assert.equal(db.prepare("SELECT show_in_nav FROM pages WHERE slug='insights'").get().show_in_nav, 0);
    assert.equal(db.prepare("SELECT headline FROM homepage_sections WHERE key='latest_insights'").get().headline, "My writing");
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM insights").get().n, 1);
  } finally { db.close(); }
});

test("legacy Insights ownership is preserved when upgrading without the extension", () => {
  const { extensionPageAvailable } = load("src/platform/extensions/navigation.ts");
  const { homepageDestinationAvailable } = load("src/platform/extensions/homepageDestinations.ts");
  const db = new DatabaseSync(":memory:");
  try {
    initializeDatabase(db, []);
    db.exec("CREATE TABLE insights(id INTEGER PRIMARY KEY, title TEXT); INSERT INTO insights VALUES (1, 'Retained'); INSERT INTO pages(slug,eyebrow,title,body) VALUES ('insights','custom','Saved page','Saved body'); DELETE FROM core_schema_migrations WHERE version = 12");
    initializeDatabase(db, []);
    assert.equal(extensionPageAvailable(db, [], "insights"), false);
    assert.equal(homepageDestinationAvailable("/insights", [], db), false);
    assert.equal(db.prepare("SELECT title FROM insights WHERE id=1").get().title, "Retained");
    assert.equal(db.prepare("SELECT title FROM pages WHERE slug='insights'").get().title, "Saved page");
  } finally { db.close(); }
});

test("database initialization supports all registered extension combinations", () => {
  const { servicesExtension } = load("src/modules/services/extension.ts");
  const { insightsExtension } = load("src/modules/insights/extension.ts");
  const services = { ...servicesExtension, isEnabled: () => true };
  const insights = { ...insightsExtension, isEnabled: () => true };
  for (const [extensions, hasServices, hasInsights] of [
    [[], false, false], [[services], true, false], [[insights], false, true], [[services, insights], true, true],
  ]) {
    const db = new DatabaseSync(":memory:");
    try {
      initializeDatabase(db, extensions);
      const tableExists = (name) => Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name));
      assert.equal(tableExists("service_items"), hasServices);
      assert.equal(tableExists("insights"), hasInsights);
      assert.equal(db.prepare("SELECT COUNT(*) AS n FROM case_studies").get().n, 0);
      assert.equal(Boolean(db.prepare("SELECT 1 FROM pages WHERE slug = 'insights'").get()), hasInsights);
      for (const table of ["homepage_sections", "about_sections"]) assert.equal(Boolean(db.prepare(`SELECT 1 FROM ${table} WHERE key = 'latest_insights'`).get()), hasInsights);
      if (hasServices) assert.equal(db.prepare("SELECT COUNT(*) AS n FROM service_items").get().n, 0);
      if (hasInsights) {
        assert.equal(db.prepare("SELECT COUNT(*) AS n FROM insights").get().n, 0);
        db.prepare("INSERT INTO insights (slug, title, excerpt, published_at, body) VALUES (?, ?, ?, ?, ?)").run("owner-article", "Owner article", "Excerpt", "2026-01-01", "Edited by the owner");
        initializeDatabase(db, extensions);
        assert.equal(db.prepare("SELECT body FROM insights WHERE slug = ?").get("owner-article").body, "Edited by the owner");
        db.prepare("DELETE FROM insights WHERE slug = 'owner-article'").run();
        initializeDatabase(db, extensions);
        assert.equal(db.prepare("SELECT COUNT(*) AS n FROM insights").get().n, 0);
      }
    } finally { db.close(); }
  }
});

test("extension navigation preserves saved order and hides unavailable owners", () => {
  const { servicesExtension } = load("src/modules/services/extension.ts");
  const { extensionPageAvailable, extensionFooterSections } = load("src/platform/extensions/navigation.ts");
  let enabled = true;
  const services = { ...servicesExtension, isEnabled: () => enabled };
  const db = new DatabaseSync(":memory:");
  try {
    initializeDatabase(db, [services]);
    db.prepare("UPDATE pages SET position = ?, show_in_nav = ?, nav_label = ? WHERE slug = ?").run(17, 1, "What I do", "services");
    const before = db.prepare("SELECT position, show_in_nav, nav_label FROM pages WHERE slug = ?").get("services");
    assert.equal(extensionPageAvailable(db, [services], "services"), true);
    assert.equal(extensionPageAvailable(db, [], "services"), false);
    assert.equal(extensionPageAvailable(db, [], "work"), true);
    assert.equal(extensionFooterSections(db, [services], { footer_show_services: "1" }).length, 1);
    assert.equal(extensionFooterSections(db, [], { footer_show_services: "1" }).length, 0);
    assert.equal(extensionFooterSections(db, [services], { footer_show_services: "0" }).length, 0);
    enabled = false;
    assert.equal(extensionPageAvailable(db, [services], "services"), false);
    assert.equal(extensionFooterSections(db, [services], { footer_show_services: "1" }).length, 0);
    initializeDatabase(db, []);
    enabled = true;
    initializeDatabase(db, [services]);
    assert.deepEqual(db.prepare("SELECT position, show_in_nav, nav_label FROM pages WHERE slug = ?").get("services"), before);
    assert.equal(extensionPageAvailable(db, [services], "services"), true);
  } finally { db.close(); }
});

test("Insights navigation and compact footer respect ownership without changing saved settings", () => {
  const { insightsExtension } = load("src/modules/insights/extension.ts");
  const navigation = load("src/platform/extensions/navigation.ts");
  let enabled = true;
  const insights = { ...insightsExtension, isEnabled: () => enabled };
  const installed = [insights];
  const db = new DatabaseSync(":memory:");
  try {
    initializeDatabase(db, installed);
    db.prepare("UPDATE pages SET position = ?, show_in_nav = ?, visible = ?, nav_label = ? WHERE slug = ?").run(17, 1, 1, "My writing", "insights");
    const before = db.prepare("SELECT position, show_in_nav, visible, nav_label FROM pages WHERE slug = 'insights'").get();
    const code = ts.transpileModule(fs.readFileSync("src/lib/pages.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const loaded = { exports: {} };
    const dependencies = { "@/lib/db": { db }, "@/platform/extensions/installed": { installedExtensions: installed }, "@/platform/extensions/navigation": navigation };
    new Function("require", "module", "exports", code)((name) => dependencies[name] ?? require(name), loaded, loaded.exports);
    const pages = loaded.exports;
    assert.ok(pages.getPublishedPage("insights"));
    assert.ok(pages.getNavLinks().some((link) => link.href === "/insights" && link.label === "My writing"));
    assert.ok(pages.getMainNavPages().some((page) => page.slug === "insights"));
    assert.deepEqual(navigation.extensionCompactFooterLinks(db, installed), [{ label: "Articles", href: "/insights" }]);
    enabled = false;
    assert.equal(pages.getPublishedPage("insights"), undefined);
    assert.equal(pages.getNavLinks().some((link) => link.href === "/insights"), false);
    assert.equal(pages.getMainNavPages().some((page) => page.slug === "insights"), false);
    assert.deepEqual(navigation.extensionCompactFooterLinks(db, installed), []);
    installed.length = 0;
    initializeDatabase(db, installed);
    assert.equal(pages.getPublishedPage("insights"), undefined);
    assert.deepEqual(navigation.extensionCompactFooterLinks(db, installed), []);
    assert.equal(pages.getGenericPages().some((page) => page.slug === "insights"), false);
    enabled = true; installed.push(insights);
    initializeDatabase(db, installed);
    assert.deepEqual(db.prepare("SELECT position, show_in_nav, visible, nav_label FROM pages WHERE slug = 'insights'").get(), before);
    assert.ok(pages.getNavLinks().some((link) => link.label === "My writing"));
    assert.deepEqual(navigation.extensionCompactFooterLinks(db, installed), [{ label: "Articles", href: "/insights" }]);
    db.prepare("UPDATE pages SET visible = 0 WHERE slug = 'insights'").run();
    assert.deepEqual(navigation.extensionCompactFooterLinks(db, installed), []);
  } finally { db.close(); }
});

test("homepage destination ownership survives extension removal and restores links after reinstall", () => {
  const { homepageDestinationAvailable } = load("src/platform/extensions/homepageDestinations.ts");
  const extension = { id: "example", contractVersion: 1, isEnabled: () => true, homepageDestinations: { routePrefixes: ["/examples"], anchors: ["examples"] } };
  const db = new DatabaseSync(":memory:");
  try {
    initializeDatabase(db, [extension]);
    db.prepare("UPDATE homepage_sections SET cta_primary_href = ? WHERE key = 'hero'").run("/examples/item");
    assert.equal(homepageDestinationAvailable("/examples/item", [extension], db), true);
    initializeDatabase(db, []);
    assert.equal(homepageDestinationAvailable("/examples/item", [], db), false);
    assert.equal(homepageDestinationAvailable("/#examples", [], db), false);
    assert.equal(homepageDestinationAvailable("/work", [], db), true);
    assert.equal(db.prepare("SELECT cta_primary_href FROM homepage_sections WHERE key = 'hero'").get().cta_primary_href, "/examples/item");
    initializeDatabase(db, [extension]);
    assert.equal(homepageDestinationAvailable("/examples/item", [extension], db), true);
    assert.equal(homepageDestinationAvailable("/#examples", [extension], db), true);
  } finally { db.close(); }
});

test("admin route claims survive an extension being removed and reinstalled", () => {
  const { extensionAdminRouteAvailable } = load("src/platform/extensions/adminRoutes.ts");
  const extension = { id: "example", contractVersion: 1, isEnabled: () => true, adminRoutePrefixes: ["/admin/examples", "/api/admin/examples"] };
  const db = new DatabaseSync(":memory:");
  try {
    initializeDatabase(db, [extension]);
    db.prepare("UPDATE homepage_sections SET headline = ? WHERE key = 'hero'").run("Saved content");
    assert.equal(extensionAdminRouteAvailable(db, [extension], "/admin/examples/1"), true);
    initializeDatabase(db, []);
    assert.equal(extensionAdminRouteAvailable(db, [], "/admin/examples/1"), false);
    assert.equal(extensionAdminRouteAvailable(db, [], "/api/admin/examples/1"), false);
    assert.equal(extensionAdminRouteAvailable(db, [], "/api/admin/pages"), true);
    assert.equal(db.prepare("SELECT headline FROM homepage_sections WHERE key = 'hero'").get().headline, "Saved content");
    initializeDatabase(db, [extension]);
    assert.equal(extensionAdminRouteAvailable(db, [extension], "/admin/examples/1"), true);
  } finally { db.close(); }
});

test("footer editor uses extension contributions and preserves disabled settings", () => {
  const { extensionFooterControls, extensionFooterSections, saveExtensionFooterControls } = load("src/platform/extensions/navigation.ts");
  const db = new DatabaseSync(":memory:");
  let enabled = true;
  const extension = { id: "example", contractVersion: 1, isEnabled: () => enabled, navigation: { footer: { settingKey: "footer_show_example", title: "Example", indexLink: { label: "Examples", href: "/examples" }, links: () => [{ label: "First", href: "/examples/first" }] } } };
  try {
    db.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT)");
    const controls = extensionFooterControls(db, [extension]);
    assert.equal(controls[0].visible, true);
    assert.equal(controls[0].links[0].label, "First");
    assert.equal(extensionFooterSections(db, [extension], {})[0].title, "Example");
    const empty = new FormData();
    saveExtensionFooterControls(db, [extension], empty);
    assert.equal(extensionFooterControls(db, [extension])[0].visible, false);
    assert.equal(extensionFooterSections(db, [extension], {}).length, 0);
    enabled = false;
    const checked = new FormData(); checked.set("footer_show_example", "on");
    saveExtensionFooterControls(db, [extension], checked);
    assert.deepEqual(extensionFooterControls(db, [extension]), []);
    enabled = true;
    assert.equal(extensionFooterControls(db, [extension])[0].visible, false);
    saveExtensionFooterControls(db, [extension], checked);
    assert.equal(extensionFooterControls(db, [extension])[0].visible, true);
    assert.equal(extensionFooterSections(db, [extension], {}).length, 1);
    assert.deepEqual(extensionFooterControls(db, []), []);
  } finally { db.close(); }
});

test("extension inventory reports stored content and remains available when disabled", () => {
  const { insightExtensionInventory } = load("src/modules/insights/extensionInventory.ts");
  const { servicesExtensionInventory } = load("src/modules/services/extensionInventory.ts");
  const db = new DatabaseSync(":memory:");
  try {
    db.exec("CREATE TABLE insights (published INTEGER, scheduled_at TEXT, tags TEXT); INSERT INTO insights VALUES (1, '', 'Design; Systems'), (0, '', 'design | Research'), (1, '2999-01-01T00:00', 'Research'); CREATE TABLE categories (id INTEGER PRIMARY KEY); INSERT INTO categories VALUES (1), (2); CREATE TABLE service_items (category_id INTEGER, published INTEGER, service_enabled INTEGER); INSERT INTO service_items VALUES (1, 1, 1), (2, 0, 1)");
    const insights = insightExtensionInventory(db, true);
    assert.equal(insights.rows.find((row) => row.label === "Content").value, "3 articles · 1 draft · 1 scheduled · 3 tags");
    assert.match(insights.rows.find((row) => row.label === "Public pages").value, /1 published article page/);
    assert.match(insightExtensionInventory(db, false).rows.find((row) => row.label === "Content").value, /^Kept/);
    assert.equal(servicesExtensionInventory(db, false).rows.find((row) => row.label === "Content").value, "Kept · 2 dedicated services · 1 published");
    db.exec("DROP TABLE insights; DROP TABLE service_items");
    assert.match(insightExtensionInventory(db, false).rows.find((row) => row.label === "Content").value, /0 articles/);
    assert.match(servicesExtensionInventory(db, false).rows.find((row) => row.label === "Content").value, /0 dedicated services/);
  } finally { db.close(); }
});

test("page ownership rejects competing extensions without changing the saved owner", () => {
  const { registerExtensionPages } = load("src/platform/extensions/navigation.ts");
  const db = new DatabaseSync(":memory:");
  try {
    initializeDatabase(db, []);
    assert.throws(() => registerExtensionPages(db, [{ id: "another", contractVersion: 1, isEnabled: () => true, navigation: { pageSlugs: ["services"] } }]), /already owned/);
    assert.equal(db.prepare("SELECT extension_id FROM extension_page_owners WHERE slug = ?").get("services").extension_id, "services");
  } finally { db.close(); }
});

test("failed initialization rolls back schema and migration markers", () => {
  const db = new DatabaseSync(":memory:");
  const extension = { id: "broken", contractVersion: 1, isEnabled: () => true, migrations: { afterCoreSchema: () => { throw new Error("failed extension"); } } };
  assert.throws(() => initializeDatabase(db, [extension]), /failed extension/);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='table' AND name='core_schema_migrations'").get().count, 0);
  initializeDatabase(db, []);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM core_schema_migrations").get().count, 16);
  db.close();
});

test("enabling an extension rolls its preference back if migration fails", () => {
  const db = new DatabaseSync(":memory:");
  try {
    initializeDatabase(db, []);
    db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run("extension_enabled_example", "0");
    const extension = { id: "example", contractVersion: 1, isEnabled: () => db.prepare("SELECT value FROM settings WHERE key = ?").get("extension_enabled_example").value === "1", migrations: { schema: () => { throw new Error("migration failed"); } } };
    assert.throws(() => initializeDatabase(db, [extension], () => db.prepare("UPDATE settings SET value = '1' WHERE key = ?").run("extension_enabled_example")), /migration failed/);
    assert.equal(db.prepare("SELECT value FROM settings WHERE key = ?").get("extension_enabled_example").value, "0");
  } finally { db.close(); }
});

function opportunityFixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const { readContentOpportunities } = load("src/lib/contentOpportunities.ts");
  const extensions = [load("src/modules/services/extension.ts").servicesExtension,
    load("src/modules/insights/extension.ts").insightsExtension];
  initializeDatabase(db, extensions);
  const now = new Date("2026-03-15T12:00:00Z");
  for (const slug of ["a","b","c"]) {
    db.prepare("INSERT INTO case_studies(slug,title,eyebrow,description) VALUES(?,?,'','')").run(slug,slug);
    db.prepare("INSERT INTO insights(slug,title,excerpt,published_at) VALUES(?,?,'','2025-01-01')").run(slug,slug);
    const category = db.prepare("INSERT INTO categories(name) VALUES(?)").run(slug);
    db.prepare("INSERT INTO service_items(slug,title,description,category_id) VALUES(?,?,'',?)").run(slug,slug,category.lastInsertRowid);
  }
  db.exec("UPDATE content_availability SET observed_since='2025-01-01'");
  const session = db.prepare(`INSERT INTO engagement_sessions(session_id,started_at,actor_class,measurement_version)
    VALUES(?,datetime(?,?),'likely_human',2)`);
  const page = db.prepare("INSERT INTO engagement_pages(session_id,page_key,content_type,engagement_level) VALUES(?,?,?,?)");
  const event = db.prepare(`INSERT INTO engagement_events(event_key,session_id,page_key,event_type,detail,created_at)
    VALUES(?,?,?,?,?,datetime(?,?))`);
  function visits(count, paths, engaged, previous = false, form = "") {
    for (let i=0; i<count; i++) {
      const id = crypto.randomUUID();
      const offset = "-" + ((previous ? 14 : 7) - i%7) + " days";
      session.run(id,now.toISOString(),offset);
      const submit = () => event.run(crypto.randomUUID(),id,"/contact","action","contact_submission",now.toISOString(),offset);
      if (form === "before") submit();
      for (const path of paths) {
        const type = {work:"case_study", insights:"article", services:"service"}[path.split("/")[1]];
        page.run(id,path,type,engaged ? "deep" : "visited");
        for (let n=0; n<2; n++) event.run(crypto.randomUUID(),id,path,"page_view","",now.toISOString(),offset);
      }
      if (form === "after") { submit(); submit(); }
    }
  }
  visits(20,[],false,true);
  return {db,visits,read:(audience="combined", installed=extensions) =>
    readContentOpportunities(db,installed,"7d",audience,now)};
}

test("content opportunities use separate inventories, access groups and distinct peer sessions", t => {
  const {db,visits,read} = opportunityFixture(t);
  visits(100,["/work/a","/work/b","/insights/a","/services/a"],false);
  visits(40,["/work/b","/work/c","/insights/b","/insights/c","/services/b","/services/c"],true);
  assert.equal(read().some(x => x.path === "/work/a"),false);
  visits(10,["/work/a"],false);
  const results = read().filter(x => x.rule === "weakEngagement");
  assert.deepEqual(results.map(x => x.path),["/insights/a","/services/a"]);
  assert.deepEqual(results[0].evidence.reference,{sessions:40,successes:40});
  assert.equal(results[0].evidence.subject.sessions,100);
  assert.deepEqual(read("uncertain"),[]);
  db.exec("UPDATE engagement_sessions SET measurement_version=1 WHERE rowid=1");
  assert.deepEqual(read(),[]);
  db.exec("UPDATE engagement_sessions SET measurement_version=2 WHERE rowid=1");
  assert.ok(read("combined",[]).every(x => x.contentType === "case_study"));
  db.exec("UPDATE service_items SET service_enabled=0 WHERE slug='c'; UPDATE insights SET published=0 WHERE slug='c'");
  assert.equal(read().some(x => x.rule === "weakEngagement"),false);
});

test("opportunities exclude subject sessions from peers and require stable availability", t => {
  const {db,visits,read} = opportunityFixture(t);
  visits(20,["/work/a","/work/b"],true);
  visits(60,["/work/b","/work/c"],false);
  const result = read().find(x => x.rule === "underexposedContent");
  assert.equal(result.path,"/work/a");
  assert.deepEqual(result.evidence.reference,{sessions:60,successes:0});
  assert.equal(result.evidence.medianPeerSessions,70);
  db.exec("UPDATE case_studies SET title='New title' WHERE slug='a'");
  assert.equal(read()[0].title,"New title");
  db.exec("UPDATE case_studies SET password_required=1 WHERE slug='c'");
  assert.deepEqual(read(),[]);
  db.exec("UPDATE content_availability SET observed_since='2025-01-01'");
  assert.deepEqual(read(),[]);
  db.exec("UPDATE case_studies SET password_required=0 WHERE slug='c'");
  assert.deepEqual(read(),[]);
});

test("enquiry opportunities require repeated contributions before the first form", t => {
  const {db,visits,read} = opportunityFixture(t);
  for (const previous of [true,false]) {
    visits(50,["/insights/b","/insights/c"],true,previous);
    visits(25,["/insights/a"],true,previous,previous ? "before" : "after");
  }
  assert.deepEqual(read(),[]);
  visits(25,["/insights/a"],true,true,"after");
  const result = read().find(x => x.rule === "enquiryContribution");
  assert.equal(result.subjectRate,1);
  db.prepare("INSERT OR REPLACE INTO settings(key,value) VALUES('extension_last_change_insights',?)")
    .run(JSON.stringify({action:"enabled",at:"2026-03-06T12:00:00Z"}));
  assert.deepEqual(read(),[]);
  db.exec("DELETE FROM settings WHERE key='extension_last_change_insights'");
  assert.deepEqual(result.evidence.previous.subject,{successes:25,sessions:50});
  db.exec("UPDATE insights SET scheduled_at='2026-04-01T12:00' WHERE slug='a'");
  assert.deepEqual(read(),[]);
});
