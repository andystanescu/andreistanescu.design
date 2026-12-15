const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const source = fs.readFileSync("src/components/EmptyState/EmptyState.tsx", "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const loaded = { exports: {} };
new Function("require", "module", "exports", code)((name) => name.endsWith(".module.css") ? {} : require(name), loaded, loaded.exports);
const { EmptyState } = loaded.exports;

test("initial empty state is not announced and uses the collection icon", () => {
  const html = renderToStaticMarkup(React.createElement(EmptyState, { title: "No items", description: "Add one." }));
  assert.doesNotMatch(html, /role="status"/);
  assert.match(html, /empty-layers\.svg/);
  assert.match(html, /aria-hidden="true"/);
});

test("filtered results announce their context and support a chosen heading level", () => {
  const html = renderToStaticMarkup(React.createElement(EmptyState, { reason: "no-results", announce: true, headingLevel: "h3", title: "No matches", context: "Filtered by: Design" }));
  assert.match(html, /role="status"/);
  assert.match(html, /<h3[^>]*>No matches<\/h3>/);
  assert.match(html, /Filtered by: Design/);
  assert.match(html, /empty-search\.svg/);
});

test("inline errors use their compact warning icon and omit secondary actions", () => {
  const html = renderToStaticMarkup(React.createElement(EmptyState, { variant: "inline", reason: "error", title: "Could not load", secondaryAction: "Not shown" }));
  assert.match(html, /empty-inline-warning\.svg/);
  assert.doesNotMatch(html, /Not shown/);
});
