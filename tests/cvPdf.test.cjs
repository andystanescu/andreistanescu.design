const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const renderer = require("@react-pdf/renderer");

function loadPdf() {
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
  return async (...args) => {
    const response = await exports.cvPdf(...args);
    return { response, pages };
  };
}

test("CV pages keep entries intact, wrap oversized roles and preserve whole words", async () => {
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
  const { response, pages } = await loadPdf()(draft, sources, "Alex", "Design", false);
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

test("personalised PDFs attribute highlights once and paginate longer employment histories", async () => {
  const { prepareCvDraft, populateCvSections, personaliseCv } = require("../src/lib/cvDraft.ts");
  const render = loadPdf();
  const draft = prepareCvDraft();
  draft.sections[0].entries[0].title = "Product Designer";
  draft.sections[1].entries[0].details[0].text = "I design products that help teams work together.";
  draft.sections[2].highlightLimit = 2;
  const sources = {
    experience: Array.from({ length: 10 }, (_, i) => ({
      id: "role-" + i, title: "Senior Product Designer", context: "Enterprise " + i,
      dates: (2024 - i) + " – " + (2025 - i), group: "Business software",
      description: "Led product design for a multidisciplinary team. Collaborated with engineers and researchers to improve accessibility across the platform.",
    })),
    skills: ["Prototyping", "Research", "Design systems", "Interaction design"].map(title => ({ id: title, title, group: "Design" })),
    work: ["Alpha", "Beta", "Gamma"].map((title, i) => ({ id: title, title, context: "Enterprise " + i, experienceId: "role-" + i, description: "Simplified the workflow and improved task completion." })),
  };
  draft.sections = populateCvSections(draft.sections, sources);
  for (const purpose of [{ id: "" }, { id: "ux", professionalTitle: "Design Lead", achievementIds: ["Gamma", "Beta"] }]) {
    const { pages } = await render(personaliseCv(draft, sources, purpose.id, purpose), sources, "Alex Smith", purpose.id, false);
    const lines = node => [...(node.lines || []).map(line => line.string), ...(node.children || []).flatMap(lines)];
    const text = pages.flatMap(lines).join(" ");
    assert.equal(pages.length, 2);
    assert.ok(text.includes(purpose.professionalTitle || "Product Designer"));
    assert.ok(text.indexOf(purpose.id ? "Gamma Enterprise 2" : "Alpha Enterprise 0") < text.indexOf("Beta Enterprise 1"));
    for (const name of ["Alpha", "Beta", "Gamma"]) assert.equal(text.split(name).length, 2);
    assert.ok(text.includes("Enterprise 9") && text.includes("Interaction design"));
    for (const page of pages) assert.ok(page.children.filter(row => !row.props.fixed).every(row => row.box.top + row.box.height <= 782));
  }
});
