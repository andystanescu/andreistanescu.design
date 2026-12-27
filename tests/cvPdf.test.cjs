const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const renderer = require("@react-pdf/renderer");

test("CV pages keep entries intact, wrap oversized roles and preserve whole words", async () => {
  let pages;
  const renderToBuffer = doc => renderer.renderToBuffer(React.cloneElement(doc, {
    onRender: result => { pages = result._INTERNAL__LAYOUT__DATA_.children; },
  }));
  const js = ts.transpileModule(fs.readFileSync("src/lib/cvPdf.tsx", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const exports = {};
  new Function("require", "exports", js)(name => {
    if (name === "./cvDraft") return require("../src/lib/cvDraft.ts");
    if (name === "@react-pdf/renderer") return { ...renderer, renderToBuffer };
    return require(name);
  }, exports);
  const entry = (title, text) => ({ id: title, title, context: "", details: [{id: "body", text}] });
  const section = (kind, entries) => ({ id: kind, kind, title: "", entries });
  const draft = { sections: [
    { ...section("profile", [entry("Product designer", "")]), name: "Alex Smith" },
    section("work", [{ ...entry("Highlight", ""), sourceId: "work" }]),
    section("experience", [
      entry("First role", "Design and accessibility. ".repeat(85)),
      entry("Second role", "Collaboration and accessibility. ".repeat(34) + "End of role"),
      entry("Oversized role", "Research and accessibility. ".repeat(220) + "Last responsibility"),
    ]),
  ] };
  const sources = { work: [{ id: "work", title: "Private reference", description: "Improved accessibility" }], experience: [] };
  const response = await exports.cvPdf(draft, sources, "Alex", "Design", false);
  assert.equal(response.status, 200);
  function lines(node) {
    return [...(node.lines || []).map(line => line.string), ...(node.children || []).flatMap(lines)];
  }
  const content = pages.map(page => lines(page).join("\n"));
  assert.ok(pages.length >= 3);
  for (const page of pages) {
    assert.ok(page.children.filter(row => !row.props.fixed).every(row => row.box.top + row.box.height <= 782));
  }
  assert.match(content[0], /Improved accessibility/);
  assert.doesNotMatch(content.join(""), /Private reference|Case study:|-\n/);
  assert.ok(!content[0].includes("Second role"));
  assert.match(content[1], /Second role[\s\S]*End of role/);
  assert.match(content.at(-1), /Last responsibility/);
  assert.equal((content.join("").match(/accessibility/g) || []).length, 340);
});
