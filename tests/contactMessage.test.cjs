const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
function load(path, dependencies = {}) {
  const code = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", code)((name) => dependencies[name] ?? require(name), module, module.exports);
  return module.exports;
}
const cv = load("src/lib/cvHighlights.ts");
const { buildContactMessage } = load("src/lib/contactMessage.ts", { "./cvHighlights": cv });
test("contact enquiry retains shared CV purposes and the permanent unsure option", () => {
  const purposes = JSON.stringify([{ id: "design", name: "Design systems" }]);
  const text = buildContactMessage("Hello", "Company", "Next month", ["design", "__not_sure", "unknown"], purposes);
  assert.match(text, /Company: Company/);
  assert.match(text, /Timing: Next month/);
  assert.match(text, /Interests: Design systems, I’m not sure/);
  assert.doesNotMatch(text, /unknown/);
  assert.equal(buildContactMessage("Hello", "", "", ["__not_sure"], "[]"), "Hello\n\nInterests: I’m not sure");
});
