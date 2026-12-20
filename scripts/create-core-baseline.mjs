import { createHash } from "node:crypto";
import { lstat, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createStoredZip } from "./create-update-package.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sourceExtensions = /\.(ts|tsx|css)$/;
const excludedTrees = ["src/modules", "src/app/insights", "src/app/services", "src/app/admin/(dashboard)/insights", "src/app/admin/(dashboard)/services", "src/app/api/admin/insights", "src/app/api/admin/services"];
const fixedFiles = ["package.json", "package-lock.json", "next.config.ts", "tsconfig.json", "scripts/build-live-preview.cjs", "scripts/live-preview-runtime.cjs", "packages/core-domain/package.json", "packages/core-domain/tsconfig.build.json"];
const assetFiles = ["lattice-diagram.svg", "editor-toolbar-icons.svg", "logo-icon-footer.svg", "logo-icon-nav.svg", "logo-icon-nav-hover.svg", "mark-ai-design-ops.svg", "mark-design-systems.svg", "mark-governance-scale.svg", "mark-product-architecture.svg", "rail-about.svg", "rail-insights.svg", "rail-services.svg", "rail-work.svg", ...Array.from({ length: 5 }, (_, i) => `process-icon-0${i + 1}.svg`), ...Array.from({ length: 4 }, (_, i) => `about-philosophy-icon-0${i + 1}.svg`), ...Array.from({ length: 3 }, (_, i) => `about-highlight-icon-0${i + 1}.svg`)];
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function walk(root, path, allowed) {
  const result = [];
  for (const entry of (await readdir(join(root, path), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name, "en"))) {
    const name = `${path}/${entry.name}`;
    if (excludedTrees.some((tree) => name === tree || name.startsWith(`${tree}/`))) continue;
    if (entry.isSymbolicLink()) throw new Error(`Symbolic links are not permitted: ${name}`);
    if (entry.isDirectory()) result.push(...await walk(root, name, allowed));
    else if (entry.isFile() && allowed(name)) result.push(name);
  }
  return result;
}

export async function createCoreBaseline(root = projectRoot) {
  const paths = [...fixedFiles, ...(await walk(root, "src", (name) => sourceExtensions.test(name))), ...(await walk(root, "packages/core-domain/src", (name) => /\.ts$/.test(name))), ...(await walk(root, "public/assets/lattice", (name) => /\.svg$/.test(name))), ...assetFiles.map((name) => `public/assets/${name}`), "public/assets/hero/centered-glow.svg"];
  const files = [];
  for (const name of [...new Set(paths)].sort()) {
    const path = join(root, ...name.split("/"));
    if (!(await lstat(path)).isFile()) throw new Error(`Required file is not a regular file: ${name}`);
    let bytes = await readFile(path);
    if (name === "src/platform/extensions/installed.ts") bytes = Buffer.from('import { createExtensionRegistry } from "./contract";\n\nexport const installedExtensions = createExtensionRegistry([]);\n');
    else if (name === "src/platform/siteFeatures.ts") bytes = Buffer.from('export const personalLatticeAvailable = false;\n');
    else if (name === "next.config.ts") {
      const original = bytes.toString("utf8"), marker = "const nextConfig: NextConfig = {";
      if (!original.includes(marker)) throw new Error("Next.js configuration changed; review baseline root isolation.");
      bytes = Buffer.from(original.replace(marker, `${marker}\n  turbopack: { root: process.cwd() },\n  outputFileTracingRoot: process.cwd(),`));
    }
    else if (sourceExtensions.test(name)) {
      // Neutralize known portfolio identity defaults in this generated fixture.
      const text = bytes.toString("utf8").replaceAll("Andrei Stanescu", "Site owner").replaceAll("AndreiStanescu", "Site owner").replaceAll("Andrei-Stanescu", "Site-owner").replaceAll("andreistanescu.design", "example.invalid").replaceAll("Andrei", "Site owner");
      if (/andrei|istanescu/i.test(text)) throw new Error(`Portfolio identity remains in ${name}`);
      bytes = Buffer.from(text);
    }
    files.push({ path: `site/${name}`, content: bytes });
  }
  const packageJson = JSON.parse(files.find((file) => file.path === "site/package.json").content.toString());
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(packageJson.version)) throw new Error("Core version is invalid.");
  const archive = createStoredZip(files);
  return { archive, descriptor: { format: 1, coreVersion: packageJson.version, artifactSha256: sha256(archive), extensions: [] }, inventory: files.map(({ path, content }) => ({ path, size: content.length, sha256: sha256(content) })) };
}

async function main() {
  const [outputPath] = process.argv.slice(2);
  if (!outputPath || process.argv.length !== 3) throw new Error("Usage: node scripts/create-core-baseline.mjs <output.zip>");
  const output = resolve(outputPath), fromRoot = relative(projectRoot, output);
  if (fromRoot === "" || (fromRoot !== ".." && !fromRoot.startsWith(`..${sep}`) && !fromRoot.startsWith(`tmp${sep}`))) throw new Error("Output must be outside the source tree or inside its tmp directory.");
  if (!output.toLowerCase().endsWith(".zip")) throw new Error("Output filename must end in .zip.");
  const result = await createCoreBaseline();
  await writeFile(output, result.archive, { flag: "wx" });
  await writeFile(`${output}.json`, JSON.stringify({ ...result.descriptor, files: result.inventory }, null, 2) + "\n", { flag: "wx" });
  process.stdout.write(`Created Core test baseline: ${output}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
