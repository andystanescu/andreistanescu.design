const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const source = fs.readFileSync("src/components/admin/SegmentedToggle/SegmentedToggle.tsx", "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const loaded = { exports: {} };
new Function("require", "module", "exports", code)((name) => name.endsWith(".module.css") ? {} : require(name), loaded, loaded.exports);
const { SegmentedToggle } = loaded.exports;

test("segmented toggle keeps the checked checkbox value expected by forms", () => {
  const html = renderToStaticMarkup(React.createElement(SegmentedToggle, { label: "Service", name: "enabled", value: "1", defaultChecked: true }));
  const input = html.match(/<input type="checkbox"[^>]+>/)[0];
  assert.match(input, /name="enabled"/);
  assert.match(input, /value="1"/);
  assert.match(input, /checked/);
  assert.match(html, /role="switch"/);
  assert.match(html, /aria-checked="true"/);
  assert.doesNotMatch(html, /type="radio"/);
});

test("unchecked settings are omitted from normal checkbox form submission", () => {
  const html = renderToStaticMarkup(React.createElement(SegmentedToggle, { label: "Site visibility", name: "visible", onLabel: "Show", offLabel: "Hide" }));
  const input = html.match(/<input type="checkbox"[^>]+>/)[0];
  assert.doesNotMatch(input, /checked/);
  assert.match(html, /aria-checked="false"/);
  assert.match(html, /data-state="off" aria-hidden="true">Hide/);
  assert.match(html, />Show<\/span>/);
  assert.match(html, />Hide<\/span>/);
});
