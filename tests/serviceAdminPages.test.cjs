const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const ts = require("typescript");

function load(path, overrides) {
  const js = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", js)((name) => Object.hasOwn(overrides, name) ? overrides[name] : require(name), loaded, loaded.exports);
  return loaded.exports.default;
}

test("legacy Services pages redirect to category management without altering service records", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE service_items(id INTEGER PRIMARY KEY, category_id INTEGER); INSERT INTO service_items VALUES (1, 42), (2, NULL)");
  const redirect = (url) => { throw new Error(`redirect:${url}`); };
  const notFound = () => { throw new Error("not-found"); };
  const overrides = { "next/navigation": { redirect, notFound }, "@/lib/db": { db } };
  try {
    assert.throws(() => load("src/modules/services/adminPages/ServicesPage.tsx", overrides)(), /redirect:\/admin\/categories/);
    assert.throws(() => load("src/modules/services/adminPages/NewServicePage.tsx", overrides)(), /redirect:\/admin\/categories/);
    const edit = load("src/modules/services/adminPages/EditServicePage.tsx", overrides);
    await assert.rejects(edit({ params: Promise.resolve({ id: "1" }) }), /redirect:\/admin\/categories\/42/);
    for (const id of ["2", "3"]) await assert.rejects(edit({ params: Promise.resolve({ id }) }), /not-found/);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM service_items").get().n, 2);
  } finally { db.close(); }
});

test("Services settings page supplies the saved page and errors to the shared form", async () => {
  const page = { slug: "services", title: "Services" };
  const Form = () => null; const Tabs = () => null;
  const overrides = {
    "@/app/admin/(dashboard)/admin.module.css": {},
    "next/navigation": { notFound: () => { throw new Error("not-found"); } },
    "@/lib/pages": { getPage: (slug) => slug === "services" ? page : undefined },
    "@/components/admin/AdminTabs/AdminTabs": { AdminTabs: Tabs },
    "@/components/admin/PageSettingsForm/PageSettingsForm": { PageSettingsForm: Form },
    "../adminTabs": { SERVICES_TABS: [{ label: "Page settings", href: "/admin/services/settings" }] },
  };
  const render = load("src/modules/services/adminPages/ServicesSettingsPage.tsx", overrides);
  const tree = await render({ searchParams: Promise.resolve({ error: "Example error" }) });
  const [header, form] = tree.props.children;
  assert.equal(form.type, Form);
  assert.equal(form.props.page, page);
  assert.equal(form.props.error, "Example error");
  assert.equal(form.props.redirect, "/admin/services/settings");
  assert.equal(header.props.children[1].type, Tabs);
  assert.equal(header.props.children[1].props.active, "/admin/services/settings");
});
