/* Generate a source-linked snapshot; runtime theme overrides are not included. */
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('postcss');
const ts = require('typescript');
const Module = require('node:module');

const root = process.cwd();
const slash = (p) => p.split(path.sep).join('/');
function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });
}
const read = (p) => fs.readFileSync(p, 'utf8');
const relative = (p) => slash(path.relative(root, p));
const srcFiles = files(path.join(root, 'src'));
const cssFiles = srcFiles.filter((p) => p.endsWith('.css'));
const codeFiles = srcFiles.filter((p) => /\.(tsx|ts)$/.test(p));
const variables = {};
const tokenReferences = {};
const typography = {};
for (const file of cssFiles) {
  const css = postcss.parse(read(file), { from: file });
  css.walkDecls((decl) => {
    for (const match of decl.value.matchAll(/var\(\s*(--[\w-]+)/g)) {
      const refs = tokenReferences[match[1]] ||= [];
      const source = relative(file);
      if (!refs.includes(source)) refs.push(source);
    }
  });
  css.walkDecls(/^--/, (decl) => {
    const context = [];
    for (let p = decl.parent; p && p.type !== 'root'; p = p.parent) {
      if (p.type === 'rule') context.unshift(p.selector);
      if (p.type === 'atrule') context.unshift(`@${p.name} ${p.params}`);
    }
    (variables[decl.prop] ||= []).push({ value: decl.value, selector: context, source: relative(file), line: decl.source.start.line });
  });
  if (relative(file) === 'src/app/globals.css') css.walkRules((rule) => {
    if (!/^\.(display-|heading-|body-|label-|mono-)/.test(rule.selector)) return;
    const context = [];
    for (let p = rule.parent; p && p.type !== 'root'; p = p.parent) if (p.type === 'atrule') context.unshift(`@${p.name} ${p.params}`);
    (typography[rule.selector] ||= []).push({ context, declarations: Object.fromEntries((rule.nodes || []).filter((n) => n.type === 'decl').map((n) => [n.prop, n.value])) });
  });
}
const primitives = {}, semantic = {}, foundations = {}, componentVariables = {};
for (const [name, definitions] of Object.entries(variables).sort(([a], [b]) => a.localeCompare(b))) {
  const target = /^--colour-/.test(name) ? primitives : /^--(bg-|text-|border-|action-|accent-|focus-ring)/.test(name) ? semantic : /^--(space-|radius-|font-|type-|layout-|hero-|nav-height)/.test(name) ? foundations : componentVariables;
  target[name] = definitions;
}
function scan(file) {
  const text = read(file);
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const imports = [], exports = [];
  for (const node of tree.statements) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) imports.push(node.moduleSpecifier.text);
    if (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      if (node.name?.text) exports.push(node.name.text);
      if (ts.isVariableStatement(node)) for (const declaration of node.declarationList.declarations) if (ts.isIdentifier(declaration.name)) exports.push(declaration.name.text);
      if (node.modifiers.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) exports.push('default');
    }
  }
  return { text, imports, exports: [...new Set(exports)] };
}
const code = new Map(codeFiles.map((f) => [relative(f), scan(f)]));
function resolveImport(from, specifier) {
  let base;
  if (specifier.startsWith('@/')) base = path.join(root, 'src', specifier.slice(2));
  else if (specifier.startsWith('.')) base = path.resolve(root, path.dirname(from), specifier);
  else return null;
  for (const candidate of [base, `${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts')]) if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return relative(candidate);
  return null;
}
const usedBy = {};
for (const [file, info] of code) for (const specifier of info.imports) {
  const resolved = resolveImport(file, specifier);
  if (resolved) (usedBy[resolved] ||= []).push(file);
}
const components = [];
for (const [file, info] of code) {
  if (!file.startsWith('src/components/') || !file.endsWith('.tsx')) continue;
  const dir = path.dirname(file);
  const stylesheets = cssFiles.map(relative).filter((p) => path.dirname(p) === dir);
  const sourceText = [info.text, ...stylesheets.map((p) => read(path.join(root, p)))].join('\n');
  components.push({ name: path.basename(file, '.tsx'), source: file, area: file.startsWith('src/components/admin/') || file.startsWith('src/components/AdminBar/') ? 'admin' : 'public-or-shared', clientComponent: /^\s*["']use client["']/.test(info.text), exports: info.exports, stylesheets, usedBy: (usedBy[file] || []).sort(), tokensReferenced: [...new Set(sourceText.match(/--[a-zA-Z][\w-]*/g) || [])].filter((name) => variables[name]).sort() });
}
const routes = [...code.entries()].filter(([file]) => /^src\/app\/.*(page|layout)\.tsx$/.test(file)).map(([file, info]) => ({ source: file, area: file.startsWith('src/app/admin/') ? 'admin' : 'public', kind: file.endsWith('/layout.tsx') ? 'layout' : 'page', componentImports: info.imports.map((s) => resolveImport(file, s)).filter((s) => s?.startsWith('src/components/')) }));
const groups = [
  { name: 'Foundations', sections: ['colours', 'typography', 'spacing', 'elevation', 'icons', 'brand'] },
  { name: 'Site components', sections: ['buttons', 'navigation', 'cards', 'media', 'feedback', 'patterns', 'layouts'] },
  { name: 'Admin components', sections: ['forms', 'filters', 'dashboard', 'upload', 'image-upload', 'metadata', 'rich-text', 'reorder', 'admin-editors'] },
];
const themeSource = path.join(root, 'packages/core-domain/src/themePalette.ts');
const themeModule = new Module(themeSource, module);
themeModule.filename = themeSource;
themeModule.paths = module.paths;
themeModule._compile(ts.transpileModule(read(themeSource), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, themeSource);
const themeApi = themeModule.exports;
const defaultTheme = themeApi.resolveTheme(themeApi.DEFAULT_PALETTE_ANCHORS);
// The root declarations are the actual out-of-box theme when no saved theme
// exists. Generated palettes support the editor, but do not replace those CSS
// defaults until a user publishes a theme.
function rootDefault(definitions) {
  return definitions.find((d) => d.source === 'src/app/globals.css' && d.selector.length === 1 && d.selector[0].includes(':root'));
}
function defaultTokens(tokens) {
  return Object.fromEntries(Object.entries(tokens).flatMap(([name, definitions]) => {
    const definition = rootDefault(definitions);
    return definition ? [[name, { value: definition.value, source: definition.source }]] : [];
  }));
}
function semanticDefaults(tokens) {
  return Object.fromEntries(Object.entries(tokens).flatMap(([name, definitions]) => {
    const base = rootDefault(definitions);
    const dark = definitions.find((d) => d.source === 'src/app/globals.css' && d.selector.some((s) => s.includes('[data-theme="dark"]')));
    if (!base && !dark) return [];
    return [[name, { light: base?.value ?? null, dark: dark?.value ?? base?.value ?? null, source: 'src/app/globals.css' }]];
  }));
}
function localDefaults(tokens) {
  return Object.fromEntries(Object.entries(tokens).flatMap(([name, definitions]) => {
    const definition = definitions.find((d) => !d.selector.some((s) => s.startsWith('@') || /:(?:hover|active|focus|disabled|checked)\b/.test(s)));
    return definition ? [[name, { value: definition.value, selector: definition.selector, source: definition.source }]] : [];
  }));
}
const inventory = components.sort((a, b) => a.source.localeCompare(b.source));
const output = {
  schemaVersion: 2,
  name: 'Platform design system',
  description: 'Inventory of the default public and admin design system. Token values describe the out-of-box implementation, not a saved, customised theme.',
  primitives: { colour: defaultTokens(primitives), generatedPalettes: { anchors: themeApi.DEFAULT_PALETTE_ANCHORS, tones: themeApi.THEME_TONES, values: defaultTheme.palettes, source: 'packages/core-domain/src/themePalette.ts' } },
  semanticTokens: { colour: semanticDefaults(semantic), componentScoped: localDefaults(componentVariables), modes: ['light', 'dark'], source: 'src/app/globals.css' },
  foundations: {
    spacing: defaultTokens(Object.fromEntries(Object.entries(foundations).filter(([name]) => name.startsWith('--space-')))),
    radius: defaultTokens(Object.fromEntries(Object.entries(foundations).filter(([name]) => name.startsWith('--radius-')))),
    typography: { tokens: defaultTokens(Object.fromEntries(Object.entries(foundations).filter(([name]) => /^--(font-|type-)/.test(name)))), classes: typography },
    layout: defaultTokens(Object.fromEntries(Object.entries(foundations).filter(([name]) => /^--(layout-|hero-|nav-height)/.test(name)))),
    brandAndIcons: { logoComponents: inventory.filter((c) => c.source.startsWith('src/components/Logo/')).map((c) => c.source), iconComponents: inventory.filter((c) => /\/(Icon|AdminIcon|LatticeBenefitIcon)\//.test(c.source)).map((c) => c.source), assets: files(path.join(root, 'public/assets/lattice')).filter((p) => /\.svg$/i.test(p)).map(relative).sort() },
  },
  components: { publicAndShared: inventory.filter((c) => c.area === 'public-or-shared'), admin: inventory.filter((c) => c.area === 'admin') },
  patterns: { categories: groups, examples: 'src/components/admin/DesignSystem/DesignSystem.tsx', manifest: 'src/lib/designSystemManifest.ts', public: ['homepage sections', 'service page sections', 'article and case study heroes', 'content cards and filters', 'comparison and gallery', 'testimonials', 'navigation and footer'], admin: ['sidebar and mobile drawer', 'section editing and live previews', 'content editors and toolbar', 'dashboard analytics panels', 'form controls and uploads', 'reorderable lists'] },
  layouts: { public: routes.filter((r) => r.area === 'public'), admin: routes.filter((r) => r.area === 'admin'), navigationStyles: ['default', 'masthead', 'islands', 'menu-first', 'floating-rail'], sources: ['src/app/globals.css', 'src/app/layout.tsx', 'src/app/admin/(dashboard)/layout.tsx', 'src/components/Nav/Nav.module.css', 'src/components/admin/AdminNav/AdminNav.module.css'] },
  provenance: { generator: 'scripts/generate-design-inventory.cjs', command: 'node scripts/generate-design-inventory.cjs', defaultThemeSource: 'src/app/globals.css', limitations: ['Imports are static references, not proof a component appears on every render.', 'Inline styles, dynamic imports and third-party components may not be fully represented.', 'Values are CSS declarations, not computed values; contextual responsive behavior remains in source stylesheets.'], referencesWithoutCssDefinition: Object.fromEntries(Object.entries(tokenReferences).filter(([token]) => !variables[token]).sort(([a], [b]) => a.localeCompare(b))) },
};
const dest = path.join(root, 'docs', 'platform-design-inventory.json');
fs.writeFileSync(dest, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Wrote ${relative(dest)}: ${components.length} components, ${Object.keys(variables).length} tokens, ${routes.length} pages and layouts.`);
