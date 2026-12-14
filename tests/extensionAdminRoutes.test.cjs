const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const ts = require("typescript");

function load(path, dependencies = {}) {
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", code)((name) => dependencies[name] ?? require(name), loaded, loaded.exports);
  return loaded.exports;
}

test("proxy enforces extension ownership and retains authentication", () => {
  const db = new DatabaseSync(":memory:");
  const { createExtensionAdminRouteOwnership } = load("src/lib/database/migrations/0007-extension-admin-route-ownership.ts");
  const { registerExtensionAdminRoutes, extensionAdminRouteAvailable } = load("src/platform/extensions/adminRoutes.ts");
  createExtensionAdminRouteOwnership(db);
  let enabled = true;
  const extension = { id: "example", contractVersion: 1, isEnabled: () => enabled, adminRoutePrefixes: ["/admin/examples", "/api/admin/examples"] };
  const installed = [extension];
  registerExtensionAdminRoutes(db, installed);
  class Response { constructor(body, init) { this.body = body; this.status = init.status; } static next() { return { status: 200 }; } static json(body, init) { return { body, status: init.status }; } static redirect(url) { return { status: 307, url: url.toString() }; } }
  const { proxy } = load("src/proxy.ts", { "next/server": { NextResponse: Response }, "@/lib/auth": { SESSION_COOKIE_NAME: "session", verifySessionToken: (token) => token === "valid" }, "@/lib/db": { db }, "@/platform/extensions/installed": { installedExtensions: installed }, "@/platform/extensions/adminRoutes": { extensionAdminRouteAvailable }, "@/platform/extensions/homepageDestinations": { homepageDestinationAvailable: () => true }, "@/platform/extensions/publicSections": { extensionPublicRouteExists: () => true } });
  const request = (path, token) => ({ nextUrl: { pathname: path }, url: `http://localhost${path}`, cookies: { get: () => token ? { value: token } : undefined } });
  try {
    assert.equal(proxy(request("/admin/examples/one", "valid")).status, 200);
    assert.equal(proxy(request("/api/admin/examples/one", "valid")).status, 200);
    assert.equal(proxy(request("/api/admin/examples/one")).status, 401);
    assert.match(proxy(request("/admin/examples/one")).url, /\/admin\/login/);
    assert.equal(proxy(request("/admin/login")).status, 200);
    assert.equal(proxy(request("/api/admin/setup")).status, 200);
    enabled = false;
    assert.equal(proxy(request("/admin/examples/one", "valid")).status, 404);
    assert.equal(proxy(request("/api/admin/examples/one", "valid")).status, 404);
    assert.equal(proxy(request("/api/admin/examples-other", "valid")).status, 200);
    assert.equal(proxy(request("/api/admin/examples-other")).status, 401);
    enabled = true; installed.length = 0;
    assert.equal(proxy(request("/admin/examples", "valid")).status, 404);
    assert.equal(proxy(request("/api/admin/examples", "valid")).status, 404);
    installed.push(extension);
    assert.equal(proxy(request("/admin/examples", "valid")).status, 200);
    assert.throws(() => registerExtensionAdminRoutes(db, [{ ...extension, id: "other", adminRoutePrefixes: ["/admin/examples/child"] }]), /already owned/);
  } finally { db.close(); }
});

test("proxy returns a non-cacheable 404 for disabled or removed Services before streaming", () => {
  const db = new DatabaseSync(":memory:");
  const { createExtensionDestinationOwnership } = load("src/lib/database/migrations/0006-extension-destination-ownership.ts");
  const { registerHomepageDestinations, homepageDestinationAvailable } = load("src/platform/extensions/homepageDestinations.ts");
  const { extensionPublicRouteExists } = load("src/platform/extensions/publicSections.ts");
  const { servicePublicRouteExists } = load("src/modules/services/publicRoute.ts");
  createExtensionDestinationOwnership(db);
  db.exec("CREATE TABLE categories(id INTEGER PRIMARY KEY); CREATE TABLE service_items(slug TEXT, category_id INTEGER, published INTEGER, service_enabled INTEGER); INSERT INTO categories VALUES (1); INSERT INTO service_items VALUES ('design-systems', 1, 1, 1), ('draft', 1, 0, 1), ('disabled', 1, 1, 0), ('orphan', 99, 1, 1), ('café', 1, 1, 1)");
  let enabled = true;
  const service = { id: "services", contractVersion: 1, isEnabled: () => enabled, homepageDestinations: { routePrefixes: ["/services"] }, publicRouteExists: servicePublicRouteExists };
  const installed = [service];
  registerHomepageDestinations(db, installed);
  class Response { constructor(body, init) { this.body = body; this.status = init.status; this.headers = init.headers; } static next() { return { status: 200 }; } }
  const { proxy, config } = load("src/proxy.ts", { "next/server": { NextResponse: Response }, "@/lib/auth": { SESSION_COOKIE_NAME: "session", verifySessionToken: () => false }, "@/lib/db": { db }, "@/platform/extensions/installed": { installedExtensions: installed }, "@/platform/extensions/adminRoutes": { extensionAdminRouteAvailable: () => true }, "@/platform/extensions/homepageDestinations": { homepageDestinationAvailable }, "@/platform/extensions/publicSections": { extensionPublicRouteExists } });
  const request = (pathname) => ({ nextUrl: { pathname }, url: `http://localhost${pathname}`, cookies: { get: () => undefined } });
  try {
    assert.ok(config.matcher.includes("/services/:path*"));
    assert.equal(proxy(request("/services")).status, 200);
    assert.equal(proxy(request("/services/design-systems")).status, 200);
    assert.equal(proxy(request("/services/caf%C3%A9")).status, 200);
    for (const path of ["/services/missing", "/services/draft", "/services/disabled", "/services/orphan", "/services/design-systems/extra", "/services/%E0%A4%A"]) assert.equal(proxy(request(path)).status, 404, path);
    enabled = false;
    for (const path of ["/services", "/services/design-systems", "/services/missing"]) {
      const response = proxy(request(path));
      assert.equal(response.status, 404);
      assert.equal(response.headers["Cache-Control"], "no-store");
    }
    enabled = true; installed.length = 0;
    assert.equal(proxy(request("/services")).status, 404);
    installed.push(service);
    assert.equal(proxy(request("/services")).status, 200);
  } finally { db.close(); }
});

test("extension route declarations cannot claim authentication endpoints", () => {
  const { createExtensionRegistry } = load("src/platform/extensions/contract.ts");
  const make = (prefix) => ({ id: "example", contractVersion: 1, isEnabled: () => true, adminRoutePrefixes: [prefix] });
  for (const path of ["/admin/login", "/api/admin/setup", "/api/admin/recover/child", "/admin", "/api/admin", "/public"]) assert.throws(() => createExtensionRegistry([make(path)]), /Invalid admin route/);
  assert.equal(createExtensionRegistry([make("/admin/examples")]).length, 1);
});

test("Insights returns 404 before streaming for unavailable and unpublished pages, while allowing authenticated previews", () => {
  const db = new DatabaseSync(":memory:");
  const { createExtensionDestinationOwnership } = load("src/lib/database/migrations/0006-extension-destination-ownership.ts");
  const { registerHomepageDestinations, homepageDestinationAvailable } = load("src/platform/extensions/homepageDestinations.ts");
  const { extensionPublicRouteExists } = load("src/platform/extensions/publicSections.ts");
  const { insightPublicRouteExists } = load("src/modules/insights/publicRoute.ts", { "@/lib/dateUtils": { ukDateTimeValue: () => "2026-01-01T12:00" } });
  createExtensionDestinationOwnership(db);
  db.exec("CREATE TABLE pages(slug TEXT, visible INTEGER); INSERT INTO pages VALUES ('insights', 1); CREATE TABLE insights(slug TEXT, published INTEGER, scheduled_at TEXT); INSERT INTO insights VALUES ('published', 1, ''), ('draft', 0, ''), ('future', 1, '2099-01-01T12:00'), ('café', 1, '')");
  let enabled = true;
  const extension = { id: "insights", isEnabled: () => enabled, homepageDestinations: { routePrefixes: ["/insights"] }, publicRouteExists: insightPublicRouteExists };
  const installed = [extension];
  registerHomepageDestinations(db, installed);
  class Response { constructor(body, init) { this.status = init.status; this.headers = init.headers; } static next() { return { status: 200 }; } }
  const { proxy, config } = load("src/proxy.ts", { "next/server": { NextResponse: Response }, "@/lib/auth": { SESSION_COOKIE_NAME: "session", verifySessionToken: (token) => token === "valid" }, "@/lib/db": { db }, "@/platform/extensions/installed": { installedExtensions: installed }, "@/platform/extensions/adminRoutes": { extensionAdminRouteAvailable: () => true }, "@/platform/extensions/homepageDestinations": { homepageDestinationAvailable }, "@/platform/extensions/publicSections": { extensionPublicRouteExists } });
  const request = (path, token) => { const url = new URL(path, "http://localhost"); return { nextUrl: url, url: url.href, cookies: { get: () => token ? { value: token } : undefined } }; };
  try {
    assert.ok(config.matcher.includes("/insights/:path*"));
    for (const path of ["/insights", "/insights/published", "/insights/caf%C3%A9"]) assert.equal(proxy(request(path)).status, 200, path);
    for (const path of ["/insights/missing", "/insights/draft", "/insights/future", "/insights/draft?preview=1", "/insights/published/extra", "/insights/%E0%A4%A"]) assert.equal(proxy(request(path)).status, 404, path);
    assert.equal(proxy(request("/insights/draft?preview=1", "valid")).status, 200);
    assert.equal(proxy(request("/insights/future?preview=1", "valid")).status, 200);
    assert.equal(proxy(request("/insights/draft", "valid")).status, 404);
    db.exec("UPDATE pages SET visible = 0 WHERE slug = 'insights'");
    assert.equal(proxy(request("/insights")).status, 404);
    enabled = false;
    for (const path of ["/insights", "/insights/published", "/insights/draft?preview=1"]) {
      const response = proxy(request(path, "valid"));
      assert.equal(response.status, 404);
      assert.equal(response.headers["Cache-Control"], "no-store");
    }
  } finally { db.close(); }
});
