const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function load(file, dependencies = {}) {
  const source = fs.readFileSync(file, "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", js)((name) => name.endsWith(".module.css") ? {} : /^\.\/(LiveCode|RelatedInsight|Assessment|Gallery|Comparison)NodeView$/.test(name) ? { [name.slice(2)]: () => null } : dependencies[name] ?? require(name), loaded, loaded.exports);
  return loaded.exports;
}
const dir = "src/components/admin/RichTextEditor/extensions";
const { GalleryBlock } = load(`${dir}/GalleryBlock.ts`);
const { BeforeAfterBlock } = load(`${dir}/BeforeAfterBlock.ts`);
const { RelatedInsightBlock } = load(`${dir}/RelatedInsightBlock.ts`);
const { InteractiveCodeBlock } = load(`${dir}/InteractiveCodeBlock.ts`);
const { AssessmentBlock } = load(`${dir}/AssessmentBlock.ts`);
const { CalloutBlock } = load(`${dir}/CalloutBlock.ts`);
const { ResizableImage } = load(`${dir}/ResizableImage.ts`);
const { AttributedBlockquote, StyledParagraph } = load(`${dir}/TextBlocks.ts`);
const { splitInteractiveBlocks } = load("src/lib/interactiveBlocks.ts");
const toc = load("src/lib/tableOfContents.ts");
const { splitAssessmentBlock } = load("src/lib/assessmentPlacement.ts", { "@/lib/tableOfContents": toc });

function renderedAttributes(extension, values) {
  const attributes = extension.config.addAttributes.call({ parent: () => ({}) });
  return Object.assign({}, ...Object.values(attributes).map((spec) => spec.renderHTML(values)));
}
function serializedAside(extension, values) {
  const attrs = renderedAttributes(extension, values);
  const [tag, htmlAttributes] = extension.config.renderHTML({ HTMLAttributes: attrs });
  const html = `<${tag}${Object.entries(htmlAttributes).map(([key, value]) => ` ${key}="${String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"`).join("")}></${tag}>`;
  return { html, attrs };
}
function element(attrs) { return { getAttribute: (name) => attrs[name] ?? null }; }

test("gallery and comparison attributes survive editor serialization and public parsing", () => {
  const images = [{ src: "/uploads/first.png", alt: "First", caption: "A caption" }, { src: "/uploads/second.png", alt: "Second" }];
  const galleryValues = { images: encodeURIComponent(JSON.stringify(images)), mediaVariant: "bleed" };
  const gallery = serializedAside(GalleryBlock, galleryValues);
  const galleryAttributes = GalleryBlock.config.addAttributes();
  assert.equal(galleryAttributes.images.parseHTML(element(gallery.attrs)), galleryValues.images);
  assert.equal(galleryAttributes.mediaVariant.parseHTML(element(gallery.attrs)), "bleed");
  assert.deepEqual(splitInteractiveBlocks(gallery.html), [{ type: "gallery", images, mediaVariant: "bleed" }]);

  const comparison = { before: { src: "/uploads/old.png", alt: "Old" }, after: { src: "/uploads/new.png", alt: "New" } };
  const values = { comparison: encodeURIComponent(JSON.stringify(comparison)), mediaVariant: "contained" };
  const result = serializedAside(BeforeAfterBlock, values);
  const attributes = BeforeAfterBlock.config.addAttributes();
  assert.equal(attributes.comparison.parseHTML(element(result.attrs)), values.comparison);
  assert.deepEqual(splitInteractiveBlocks(result.html), [{ type: "beforeAfter", ...comparison, mediaVariant: "contained" }]);
});

test("related reading retains its type and target through the public parser", () => {
  const result = serializedAside(RelatedInsightBlock, { slug: "example-project", title: "Example", contentType: "case_study" });
  const attributes = RelatedInsightBlock.config.addAttributes();
  assert.equal(attributes.slug.parseHTML(element(result.attrs)), "example-project");
  assert.equal(attributes.contentType.parseHTML(element(result.attrs)), "case_study");
  assert.deepEqual(splitInteractiveBlocks(result.html), [{ type: "relatedInsight", slug: "example-project", contentType: "case_study" }]);
});

test("related reading preview and public card share content without a preview link", () => {
  const Link = ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children);
  const arrow = load("src/components/Icon/ArrowIcon.tsx");
  const action = load("src/components/ContentCardAction/ContentCardAction.tsx", { "@/components/Icon/ArrowIcon": arrow });
  const media = load("src/components/ContentCardMedia/ContentCardMedia.tsx");
  const { RelatedInsightCardView } = load("src/components/RelatedInsightCard/RelatedInsightCardView.tsx", { "next/link": Link, "@/components/ContentCardAction/ContentCardAction": action, "@/components/ContentCardMedia/ContentCardMedia": media });
  const item = { slug: "example-project", title: "Example project", contentType: "case_study", minutes: 3, thumbnail: "/uploads/example.png" };
  const preview = renderToStaticMarkup(React.createElement(RelatedInsightCardView, { ...item, preview: true }));
  const published = renderToStaticMarkup(React.createElement(RelatedInsightCardView, item));
  assert.doesNotMatch(preview, /<a\b/);
  assert.match(published, /href="\/work\/example-project"/);
  for (const markup of [preview, published]) {
    assert.match(markup, /Example project/);
    assert.match(markup, /Case study/);
    assert.match(markup, /example\.png/);
  }
});

test("live code preserves its runtime, display options and content", () => {
  const values = { interactive: true, chrome: "minimal", runtime: "react", mediaVariant: "wide", embedLabel: "Example", embedHelp: "Try it" };
  const attrs = renderedAttributes(InteractiveCodeBlock, values);
  const attrText = Object.entries(attrs).map(([key, value]) => ` ${key}="${value}"`).join("");
  const result = splitInteractiveBlocks(`<pre${attrText}><code class="language-tsx">const value = 1 &lt; 2;</code></pre>`);
  assert.deepEqual(result, [{ type: "live", chrome: "minimal", runtime: "react", language: "tsx", code: "const value = 1 < 2;", mediaVariant: "wide", label: "Example", help: "Try it" }]);
});

test("assessment and callout keep their established markup", () => {
  const [tag, attrs] = AssessmentBlock.config.renderHTML();
  const markup = `<${tag} data-assessment-block="${attrs["data-assessment-block"]}"></${tag}>`;
  const split = splitAssessmentBlock(`<p>Before</p>${markup}<p>After</p>`);
  assert.equal(split.before, "<p>Before</p>");
  assert.equal(split.after, "<p>After</p>");
  const callout = renderedAttributes(CalloutBlock, { variant: "decision", title: "Decision" });
  assert.deepEqual(callout, { "data-callout": "decision", "data-callout-title": "Decision", "aria-label": "Decision" });
});

test("images, quote attribution and paragraph styles retain their saved attributes", () => {
  const imageAttrs = ResizableImage.config.addAttributes.call({ parent: () => ({}) });
  const img = element({ width: "640", "data-caption": "A caption", "data-source": "Source", "data-media-variant": "wide" });
  img.closest = () => null;
  assert.equal(imageAttrs.width.parseHTML(img), "640");
  assert.equal(imageAttrs.caption.parseHTML(img), "A caption");
  assert.equal(imageAttrs.source.parseHTML(img), "Source");
  assert.equal(imageAttrs.mediaVariant.parseHTML(img), "wide");
  const figure = ResizableImage.config.renderHTML({ HTMLAttributes: { src: "/uploads/image.png" }, node: { attrs: { caption: "A caption", source: "Source", mediaVariant: "wide" } } });
  assert.equal(figure[0], "figure");
  assert.deepEqual(figure[1], { "data-media-variant": "wide" });
  assert.equal(figure[3][0], "figcaption");
  const quote = AttributedBlockquote.config.addAttributes().attribution;
  assert.equal(quote.parseHTML(element({ "data-attribution": "A person" })), "A person");
  assert.deepEqual(quote.renderHTML({ attribution: "A person" }), { "data-attribution": "A person" });
  const paragraph = StyledParagraph.config.addAttributes().className;
  assert.deepEqual(paragraph.renderHTML({ className: "label-eyebrow" }), { class: "label-eyebrow" });
});
