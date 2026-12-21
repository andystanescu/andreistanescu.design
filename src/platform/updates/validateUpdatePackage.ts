import { createHash, createPublicKey, verify } from "node:crypto";
import { compareReleaseVersions, validateSupportedCoreVersions, verifyReleaseManifest } from "./releaseManifest.ts";

const MAX_PACKAGE = 50 * 1024 * 1024;
const MAX_MANIFEST = 256 * 1024;
const MAX_FILES = 2000;
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
const FORBIDDEN = new Set([".env", ".git", ".aws", ".codex", "node_modules", "data", "uploads"]);
type Entry = { name: string; data: Buffer; crc: number; offset: number };
export type ValidatedUpdatePackage = { version: string; minimumNode: string; minimumCore: string; supportedCoreVersions: string[]; files: { path: string; size: number; sha256: string }[] };

function fail(message: string): never { throw new Error(message); }
function sha256(data: Buffer): string { return createHash("sha256").update(data).digest("hex"); }
function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) { crc ^= byte; for (let n = 0; n < 8; n++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ 0xffffffff) >>> 0;
}
function safePath(path: string): boolean {
  const parts = path.split("/");
  return parts.length >= 3 && parts[0] === "payload" && ["app", "extensions", "migrations"].includes(parts[1]) && parts.every((name) => SEGMENT.test(name) && !name.endsWith(".") && !FORBIDDEN.has(name.toLowerCase()) && !name.toLowerCase().startsWith(".env") && !/\.(pem|key|p12|pfx|db|sqlite|sqlite3)$/i.test(name) && !RESERVED.test(name));
}

/** Parse the restricted, uncompressed v1 ZIP format without extracting files. */
export function readRestrictedArchive(archive: Buffer, kind: "update" | "baseline" = "update"): Entry[] {
  if (archive.length < 22 || archive.length > MAX_PACKAGE) fail("Package size is invalid or exceeds 50 MiB.");
  const end = archive.length - 22;
  if (archive.readUInt32LE(end) !== 0x06054b50 || archive.readUInt16LE(end + 4) !== 0 || archive.readUInt16LE(end + 6) !== 0 || archive.readUInt16LE(end + 20) !== 0) fail("Invalid ZIP end record.");
  const count = archive.readUInt16LE(end + 10), directorySize = archive.readUInt32LE(end + 12), directoryOffset = archive.readUInt32LE(end + 16);
  if (count < (kind === "update" ? 2 : 1) || count > MAX_FILES + 1 || archive.readUInt16LE(end + 8) !== count || directoryOffset + directorySize !== end) fail("Invalid ZIP directory.");
  const entries: Entry[] = [], names = new Set<string>();
  let position = directoryOffset, localEnd = 0;
  for (let index = 0; index < count; index++) {
    if (position + 46 > end || archive.readUInt32LE(position) !== 0x02014b50) fail("Invalid ZIP directory entry.");
    const madeBy = archive.readUInt16LE(position + 4), flags = archive.readUInt16LE(position + 8), method = archive.readUInt16LE(position + 10);
    const crc = archive.readUInt32LE(position + 16), size = archive.readUInt32LE(position + 20), unpacked = archive.readUInt32LE(position + 24);
    const nameSize = archive.readUInt16LE(position + 28), extraSize = archive.readUInt16LE(position + 30), commentSize = archive.readUInt16LE(position + 32), disk = archive.readUInt16LE(position + 34), attributes = archive.readUInt32LE(position + 38), offset = archive.readUInt32LE(position + 42);
    if (flags !== 0x800 || method !== 0 || size !== unpacked || extraSize !== 0 || commentSize !== 0 || disk !== 0 || position + 46 + nameSize > end || nameSize === 0) fail("Unsupported ZIP entry.");
    // Unix file-type bits identify symlinks and special files. DOS directory bit is also forbidden.
    const unixType = (attributes >>> 16) & 0xf000;
    if ((madeBy >>> 8) === 3 && unixType !== 0 && unixType !== 0x8000 || (attributes & 0x10) !== 0) fail("Links and non-file ZIP entries are not allowed.");
    const nameBytes = archive.subarray(position + 46, position + 46 + nameSize), name = nameBytes.toString("utf8");
    const baselinePath = name.split("/");
    const safeBaseline = baselinePath.length >= 2 && baselinePath[0] === "site" && !["data", "uploads"].includes(baselinePath[1].toLowerCase()) && baselinePath.every((part) => /^[A-Za-z0-9_()[\].-]+$/.test(part) && !part.startsWith(".") && !part.endsWith(".") && (part === "data" || part === "uploads" || !FORBIDDEN.has(part.toLowerCase())) && !/\.(pem|key|p12|pfx|db|sqlite|sqlite3)$/i.test(part) && !RESERVED.test(part));
    if (!Buffer.from(name, "utf8").equals(nameBytes) || names.has(name.toLowerCase()) || (kind === "update" ? name !== "manifest.json" && !safePath(name) : !safeBaseline)) fail("Unsafe or duplicate package path.");
    names.add(name.toLowerCase());
    if (offset !== localEnd || offset + 30 > directoryOffset || archive.readUInt32LE(offset) !== 0x04034b50) fail("Invalid ZIP local entry.");
    const localName = archive.readUInt16LE(offset + 26), localExtra = archive.readUInt16LE(offset + 28), dataStart = offset + 30 + localName + localExtra;
    if (archive.readUInt16LE(offset + 6) !== flags || archive.readUInt16LE(offset + 8) !== method || archive.readUInt32LE(offset + 14) !== crc || archive.readUInt32LE(offset + 18) !== size || archive.readUInt32LE(offset + 22) !== size || localExtra !== 0 || localName !== nameSize || dataStart + size > directoryOffset || !archive.subarray(offset + 30, offset + 30 + localName).equals(nameBytes)) fail("ZIP entry headers do not match.");
    const data = archive.subarray(dataStart, dataStart + size);
    if (crc32(data) !== crc) fail("ZIP file checksum does not match.");
    entries.push({ name, data, crc, offset });
    localEnd = dataStart + size; position += 46 + nameSize;
  }
  if (position !== end || localEnd !== directoryOffset || (kind === "update" && (entries[0].name !== "manifest.json" || entries[0].data.length > MAX_MANIFEST))) fail("Invalid ZIP layout or manifest.");
  for (const name of names) {
    const parts = name.split("/");
    for (let i = 1; i < parts.length; i++) if (names.has(parts.slice(0, i).join("/"))) fail("Package contains conflicting file paths.");
  }
  return entries;
}

export function validateUpdatePackage(archive: Buffer, options: { trustedKey: string; currentVersion: string; nodeVersion: string; releaseEnvelope?: unknown }): ValidatedUpdatePackage {
  if (!Buffer.isBuffer(archive)) fail("Package must be a ZIP file.");
  if (archive.length > MAX_PACKAGE) fail("Package size is invalid or exceeds 50 MiB.");
  const release = options.releaseEnvelope === undefined ? undefined : verifyReleaseManifest(options.releaseEnvelope, options.trustedKey);
  if (release && (archive.length !== release.size || sha256(archive) !== release.sha256)) fail("Package does not match the signed release descriptor.");
  const entries = readRestrictedArchive(archive);
  let envelope: unknown;
  try { envelope = JSON.parse(entries[0].data.toString("utf8")); } catch { fail("Invalid package manifest."); }
  if (!envelope || typeof envelope !== "object") fail("Invalid package manifest.");
  const { payload, signature } = envelope as Record<string, unknown>;
  if (typeof payload !== "string" || typeof signature !== "string" || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(signature)) fail("Invalid package signature.");
  const payloadBytes = Buffer.from(payload, "base64url"), signatureBytes = Buffer.from(signature, "base64url");
  if (payloadBytes.toString("base64url") !== payload || signatureBytes.toString("base64url") !== signature || signatureBytes.length !== 64) fail("Invalid package signature.");
  let valid = false;
  try { const key = createPublicKey(options.trustedKey); valid = key.asymmetricKeyType === "ed25519" && verify(null, payloadBytes, key, signatureBytes); } catch { /* Invalid key is not trusted. */ }
  if (!valid) fail("Package signature could not be verified.");
  let raw: unknown;
  try { raw = JSON.parse(payloadBytes.toString("utf8")); } catch { fail("Invalid signed package manifest."); }
  if (!raw || typeof raw !== "object") fail("Invalid signed package manifest.");
  const manifest = raw as Record<string, unknown>;
  if ((manifest.format !== 1 && manifest.format !== 2) || typeof manifest.version !== "string" || !VERSION.test(manifest.version) || typeof manifest.minimumCore !== "string" || !VERSION.test(manifest.minimumCore) || typeof manifest.minimumNode !== "string" || !VERSION.test(manifest.minimumNode) || !Array.isArray(manifest.files) || manifest.files.length !== entries.length - 1) fail("Invalid signed package manifest.");
  if (release && manifest.version !== release.version) fail("Package version does not match its release descriptor.");
  if (compareReleaseVersions(manifest.version, options.currentVersion) < 0) fail("Package is older than the installed version. Use rollback instead.");
  if (compareReleaseVersions(options.currentVersion, manifest.minimumCore) < 0) fail(`Package requires Core ${manifest.minimumCore} or newer.`);
  const supportedCoreVersions = manifest.format === 1
    ? [manifest.minimumCore]
    : validateSupportedCoreVersions(manifest.supportedCoreVersions, manifest.minimumCore, manifest.version);
  if (!supportedCoreVersions.includes(options.currentVersion)) fail(`This ZIP does not support installed Core ${options.currentVersion}. Supported versions: ${supportedCoreVersions.join(", ")}.`);
  if (compareReleaseVersions(options.nodeVersion, manifest.minimumNode) < 0) fail(`Package requires Node.js ${manifest.minimumNode} or newer.`);
  const files: ValidatedUpdatePackage["files"] = [], listed = new Set<string>();
  const actual = new Map(entries.slice(1).map((entry) => [entry.name, entry]));
  for (const value of manifest.files) {
    if (!value || typeof value !== "object") fail("Invalid signed file entry.");
    const { path, size, sha256: hash } = value as Record<string, unknown>;
    if (typeof path !== "string" || !safePath(path) || listed.has(path.toLowerCase()) || !Number.isSafeInteger(size) || (size as number) < 0 || typeof hash !== "string" || !/^[a-f0-9]{64}$/.test(hash)) fail("Invalid signed file entry.");
    listed.add(path.toLowerCase());
    const entry = actual.get(path);
    if (!entry || entry.data.length !== size || sha256(entry.data) !== hash) fail(`Package file does not match its manifest: ${path}`);
    files.push({ path, size: size as number, sha256: hash });
  }
  return { version: manifest.version, minimumNode: manifest.minimumNode, minimumCore: manifest.minimumCore, supportedCoreVersions, files };
}
