import { compareReleaseVersions } from "./releaseManifest.ts";
import type { ValidatedUpdatePackage } from "./validateUpdatePackage.ts";

export type CandidateBaseline = { format: 1; coreVersion: string; artifactSha256: string; extensions: readonly string[] };
export type CandidatePlan = { baseline: CandidateBaseline; version: string; files: { source: string; target: string; sha256: string; size: number }[]; migrations: { owner: string; number: number; source: string; target: string; sha256: string }[] };
const extensionId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const segment = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
const forbidden = new Set([".env", ".git", ".aws", ".codex", "node_modules", "data", "uploads"]);
const migrationName = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.sql$/;
const appRoots = new Set(["src", "public", "scripts", "packages"]);
const appFiles = new Set(["package.json", "package-lock.json", "next.config.ts", "tsconfig.json"]);
function fail(message: string): never { throw new Error(message); }

/** Plan a candidate without extracting, executing, or modifying the baseline. */
export function planCandidateUpdate(manifest: ValidatedUpdatePackage, baseline: CandidateBaseline): CandidatePlan {
  if (!baseline || baseline.format !== 1 || !/^[a-f0-9]{64}$/.test(baseline.artifactSha256) || !Array.isArray(baseline.extensions) || baseline.extensions.some((id) => typeof id !== "string" || !extensionId.test(id) || id === "core") || new Set(baseline.extensions).size !== baseline.extensions.length) fail("Invalid candidate baseline.");
  // Comparison validates both versions; equal versions are supported for reinstalls.
  if (compareReleaseVersions(manifest.version, baseline.coreVersion) < 0) fail("Update is older than the candidate baseline.");
  if (compareReleaseVersions(baseline.coreVersion, manifest.minimumCore) < 0) fail("Candidate baseline does not meet the minimum Core version.");
  if (!Array.isArray(manifest.files) || !manifest.files.length || manifest.files.length > 2000) fail("Invalid update file list.");
  const files: CandidatePlan["files"] = [], migrations: CandidatePlan["migrations"] = [];
  const targets = new Set<string>(), sources = new Set<string>(), migrationIds = new Set<string>();
  const extensions = new Set(baseline.extensions);
  for (const file of manifest.files) {
    if (!file || typeof file.path !== "string" || !Number.isSafeInteger(file.size) || file.size < 0 || !/^[a-f0-9]{64}$/.test(file.sha256)) fail("Invalid update file entry.");
    const parts = file.path.split("/");
    if (parts.length < 3 || parts[0] !== "payload" || parts.some((part) => !segment.test(part) || part.endsWith(".") || forbidden.has(part.toLowerCase()) || part.toLowerCase().startsWith(".env") || /\.(pem|key|p12|pfx|db|sqlite|sqlite3)$/i.test(part) || reserved.test(part))) fail("Unsafe update path.");
    const sourceKey = file.path.toLowerCase();
    if (sources.has(sourceKey)) fail("Duplicate update source.");
    sources.add(sourceKey);
    let target: string;
    if (parts[1] === "app") {
      const path = parts.slice(2);
      if (!((path.length === 1 && appFiles.has(path[0])) || (path.length > 1 && appRoots.has(path[0]))) || (path[0] === "src" && path[1].toLowerCase() === "modules")) fail("Unsupported Core update path.");
      target = `site/${path.join("/")}`;
    } else if (parts[1] === "extensions") {
      const id = parts[2];
      if (parts.length < 4 || !extensionId.test(id) || !extensions.has(id)) fail("Update refers to an extension absent from the baseline.");
      target = `site/src/modules/${parts.slice(2).join("/")}`;
    } else if (parts[1] === "migrations") {
      const core = parts.length === 4 && parts[2] === "core";
      const extension = parts.length === 5 && parts[2] === "extensions" && extensionId.test(parts[3]) && extensions.has(parts[3]);
      if (!core && !extension) fail("Unsupported migration owner.");
      const owner = core ? "core" : parts[3], name = parts[parts.length - 1], match = migrationName.exec(name);
      if (!match || Number(match[1]) === 0) fail("Invalid migration filename.");
      const number = Number(match[1]), migrationKey = `${owner}:${number}`;
      if (migrationIds.has(migrationKey)) fail("Duplicate migration number for owner.");
      migrationIds.add(migrationKey);
      target = `migrations/${core ? "core" : `extensions/${owner}`}/${name}`;
      migrations.push({ owner, number, source: file.path, target, sha256: file.sha256 });
    } else fail("Unsupported update namespace.");
    const key = target.toLowerCase();
    if (targets.has(key)) fail("Update paths collide in the candidate.");
    targets.add(key);
    files.push({ source: file.path, target, sha256: file.sha256, size: file.size });
  }
  for (const target of targets) {
    const parts = target.split("/");
    for (let i = 1; i < parts.length; i++) if (targets.has(parts.slice(0, i).join("/"))) fail("Candidate contains conflicting file paths.");
  }
  migrations.sort((a, b) => a.owner.localeCompare(b.owner, "en") || a.number - b.number);
  return { baseline: { ...baseline, extensions: [...baseline.extensions] }, version: manifest.version, files, migrations };
}
