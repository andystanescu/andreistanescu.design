import { createHash, createPrivateKey, sign } from "node:crypto";
import { lstat, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { validateSupportedCoreVersions } from "../src/platform/updates/releaseManifest.ts";

const LIMIT = 50 * 1024 * 1024;
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const allowedRoots = new Set(["app", "extensions", "migrations"]);
const safeName = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const forbiddenNames = new Set([".env", ".git", ".aws", ".codex", "node_modules", "data", "uploads"]);
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

function checkSegment(name) {
  const lower = name.toLowerCase();
  if (!safeName.test(name) || name.endsWith(".") || forbiddenNames.has(lower) || lower.startsWith(".env") || /\.(pem|key|p12|pfx|db|sqlite|sqlite3)$/i.test(name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)) throw new Error(`Disallowed package name: ${name}`);
}

async function collect(root, directory = "", budget = { bytes: 0, count: 0 }) {
  const items = [];
  for (const name of (await readdir(join(root, directory))).sort()) {
    checkSegment(name);
    const path = directory ? `${directory}/${name}` : name;
    if (!directory && !allowedRoots.has(name)) throw new Error(`Disallowed top-level folder: ${name}`);
    const full = join(root, ...path.split("/"));
    const stat = await lstat(full);
    if (stat.isSymbolicLink()) throw new Error(`Symbolic links are not allowed: ${path}`);
    if (stat.isDirectory()) items.push(...await collect(root, path, budget));
    else if (stat.isFile() && directory) {
      budget.bytes += stat.size; budget.count++;
      if (budget.bytes > LIMIT || budget.count > 2000) throw new Error("Package exceeds its size or file-count limit.");
      const content = await readFile(full);
      if (content.length !== stat.size) throw new Error(`File changed while packaging: ${path}`);
      items.push({ path: `payload/${path}`, content, sha256: sha256(content), size: content.length });
    } else throw new Error(`Invalid package entry: ${path}`);
  }
  return items;
}

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) { crc ^= byte; for (let n = 0; n < 8; n++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ 0xffffffff) >>> 0;
}

// ZIP, stored entries only: no host timestamps, links, absolute paths or ZIP64.
export function createStoredZip(entries) {
  const local = [], central = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.path, "utf8"), content = entry.content, crc = crc32(content);
    const header = Buffer.alloc(30); header.writeUInt32LE(0x04034b50); header.writeUInt16LE(20, 4); header.writeUInt16LE(0x800, 6); header.writeUInt16LE(0x21, 12); header.writeUInt32LE(crc, 14); header.writeUInt32LE(content.length, 18); header.writeUInt32LE(content.length, 22); header.writeUInt16LE(name.length, 26);
    const record = Buffer.alloc(46); record.writeUInt32LE(0x02014b50); record.writeUInt16LE(20, 4); record.writeUInt16LE(20, 6); record.writeUInt16LE(0x800, 8); record.writeUInt16LE(0x21, 14); record.writeUInt32LE(crc, 16); record.writeUInt32LE(content.length, 20); record.writeUInt32LE(content.length, 24); record.writeUInt16LE(name.length, 28); record.writeUInt32LE(offset, 42);
    local.push(header, name, content); central.push(record, name); offset += header.length + name.length + content.length;
    if (offset > LIMIT) throw new Error("Package exceeds 50 MB.");
  }
  const index = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(index.length, 12); end.writeUInt32LE(offset, 16);
  const result = Buffer.concat([...local, index, end]);
  if (result.length > LIMIT) throw new Error("Package exceeds 50 MB.");
  return result;
}

function signedEnvelope(value, key) {
  const payload = Buffer.from(JSON.stringify(value));
  return { payload: payload.toString("base64url"), signature: sign(null, payload, key).toString("base64url") };
}

export async function createUpdatePackage({ inputDir, metadata, privateKey, packageUrl }) {
  if (!metadata || ![1, 2].includes(metadata.format) || ![metadata.version, metadata.minimumNode, metadata.minimumCore].every((value) => typeof value === "string" && versionPattern.test(value)) || !Array.isArray(metadata.notes) || metadata.notes.length > 20 || metadata.notes.some((note) => typeof note !== "string" || note.length > 500)) throw new Error("Invalid package metadata.");
  const supportedCoreVersions = validateSupportedCoreVersions(
    metadata.format === 1 && metadata.supportedCoreVersions === undefined ? [metadata.minimumCore] : metadata.supportedCoreVersions,
    metadata.minimumCore,
    metadata.version,
  );
  const url = new URL(packageUrl);
  if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error("Package URL must be an HTTPS URL without credentials or a fragment.");
  const key = createPrivateKey(privateKey);
  if (key.asymmetricKeyType !== "ed25519") throw new Error("The signing key must be an Ed25519 private key.");
  const root = await realpath(inputDir);
  const items = await collect(root);
  if (!items.length || items.length > 2000) throw new Error("A package must contain between 1 and 2000 files.");
  const seen = new Set();
  for (const item of items) { const keyName = item.path.toLowerCase(); if (seen.has(keyName)) throw new Error(`Case-insensitive path collision: ${item.path}`); seen.add(keyName); }
  const packageManifest = { format: 2, version: metadata.version, minimumNode: metadata.minimumNode, minimumCore: metadata.minimumCore, supportedCoreVersions, files: items.map(({ path, size, sha256: hash }) => ({ path, size, sha256: hash })) };
  const signedPackage = Buffer.from(JSON.stringify(signedEnvelope(packageManifest, key)));
  if (signedPackage.length > 256 * 1024) throw new Error("Package manifest is too large.");
  const archive = createStoredZip([{ path: "manifest.json", content: signedPackage }, ...items]);
  const release = { version: metadata.version, packageUrl: url.href, sha256: sha256(archive), size: archive.length, notes: metadata.notes };
  return { archive, release: signedEnvelope(release, key) };
}

async function main() {
  const [inputDir, metadataPath, keyPath, packageUrl, outputPath] = process.argv.slice(2);
  if (!inputDir || !metadataPath || !keyPath || !packageUrl || !outputPath || process.argv.length !== 7) throw new Error("Usage: node scripts/create-update-package.mjs <staged-dir> <metadata.json> <private-key.pem> <https-package-url> <output.zip>");
  const root = await realpath(inputDir), output = resolve(outputPath), fromRoot = relative(root, output);
  if (!fromRoot || (!fromRoot.startsWith(`..${sep}`) && fromRoot !== ".." && !isAbsolute(fromRoot))) throw new Error("Output must be outside the staged directory.");
  for (const source of [metadataPath, keyPath]) {
    const location = relative(root, await realpath(source));
    if (!location || (!location.startsWith(`..${sep}`) && location !== ".." && !isAbsolute(location))) throw new Error("Metadata and signing keys must be outside the staged directory.");
  }
  if (!basename(output).toLowerCase().endsWith(".zip")) throw new Error("Output filename must end in .zip.");
  const metadata = JSON.parse(await readFile(metadataPath, "utf8"));
  const result = await createUpdatePackage({ inputDir: root, metadata, privateKey: await readFile(keyPath), packageUrl });
  await writeFile(output, result.archive, { flag: "wx" });
  await writeFile(`${output}.release.json`, JSON.stringify(result.release, null, 2) + "\n", { flag: "wx" });
  process.stdout.write(`Created ${output} and its signed release descriptor.\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch((error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1; });
