import { createHash, randomBytes } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { validateUpdatePackage, type ValidatedUpdatePackage } from "./validateUpdatePackage.ts";

const KEY = "update_staged_package";
const ID = /^[a-f0-9]{32}$/;
type RecordValue = { id: string; sha256: string; stagedAt: string };
export type StagedUpdate = { id: string; stagedAt: string; version?: string; minimumNode?: string; minimumCore?: string; supportedCoreVersions?: string[]; files?: ValidatedUpdatePackage["files"]; error?: string };
const digest = (data: Buffer) => createHash("sha256").update(data).digest("hex");

function inside(parent: string, child: string) {
  const path = relative(parent, child);
  return path === "" || (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path));
}
function directory(dataDir: string) {
  const root = resolve(dataDir), publicPath = resolve(process.cwd(), "public");
  if (inside(publicPath, root)) throw new Error("Update staging must be outside the public directory.");
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const actualRoot = realpathSync.native(root);
  if (existsSync(publicPath) && inside(realpathSync.native(publicPath), actualRoot)) throw new Error("Update staging must be outside the public directory.");
  const target = join(actualRoot, "update-staging");
  mkdirSync(target, { recursive: true, mode: 0o700 });
  if (lstatSync(target).isSymbolicLink() || !inside(actualRoot, realpathSync.native(target))) throw new Error("The update staging directory is unsafe.");
  return target;
}
function current(db: DatabaseSync): RecordValue | null {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(KEY) as { value: string } | undefined;
  if (!row) return null;
  try {
    const item = JSON.parse(row.value);
    return item && ID.test(item.id) && /^[a-f0-9]{64}$/.test(item.sha256) && typeof item.stagedAt === "string" ? item : null;
  } catch { return null; }
}

/** The database transaction serializes publish/discard across app workers. */
export function stageUpdate(db: DatabaseSync, dataDir: string, bytes: Buffer, manifest: ValidatedUpdatePackage): StagedUpdate {
  const dir = directory(dataDir), id = randomBytes(16).toString("hex"), file = join(dir, `${id}.zip`);
  const stagedAt = new Date().toISOString();
  let written = false;
  db.exec("BEGIN IMMEDIATE");
  try {
    if (db.prepare("SELECT 1 FROM settings WHERE key = ?").get(KEY)) throw new Error("An update is already staged. Discard it before uploading another.");
    writeFileSync(file, bytes, { flag: "wx", mode: 0o600 }); written = true;
    db.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(KEY, JSON.stringify({ id, sha256: digest(bytes), stagedAt }));
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    if (written) { try { unlinkSync(file); } catch { /* Leave an unreferenced file if cleanup fails. */ } }
    throw error;
  }
  return { id, stagedAt, ...manifest };
}

export function readStagedUpdate(db: DatabaseSync, dataDir: string, options: { trustedKey: string | null; currentVersion: string; nodeVersion: string }): StagedUpdate | null {
  const record = current(db);
  if (!record) return null;
  const base = { id: record.id, stagedAt: record.stagedAt };
  if (!options.trustedKey) return { ...base, error: "The trusted signing key is unavailable. Configure it to review this package." };
  try {
    return { ...base, ...readVerifiedStagedPackage(db, dataDir, record.id, { ...options, trustedKey: options.trustedKey }).manifest };
  } catch (error) { return { ...base, error: error instanceof Error ? error.message : "The staged package could not be reviewed." }; }
}

/** Return the exact in-memory bytes that passed all checks for a specific staged ID. */
export function readVerifiedStagedPackage(db: DatabaseSync, dataDir: string, id: string, options: { trustedKey: string; currentVersion: string; nodeVersion: string }): { bytes: Buffer; sha256: string; manifest: ValidatedUpdatePackage } {
  if (!ID.test(id)) throw new Error("Invalid staged update.");
  const record = current(db);
  if (!record || record.id !== id) throw new Error("This staged update has changed. Refresh and try again.");
  const file = join(directory(dataDir), `${record.id}.zip`), stat = lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 50 * 1024 * 1024) throw new Error("The staged file is missing or invalid.");
  const bytes = readFileSync(file);
  const sha256 = digest(bytes);
  if (sha256 !== record.sha256) throw new Error("The staged package has changed since upload.");
  const manifest = validateUpdatePackage(bytes, options);
  // The caller must hand off these bytes, not reopen the mutable staging path.
  return { bytes, sha256, manifest };
}

export function discardStagedUpdate(db: DatabaseSync, dataDir: string, id: string): void {
  if (!ID.test(id)) throw new Error("Invalid staged update.");
  db.exec("BEGIN IMMEDIATE");
  try {
    const record = current(db);
    if (!record || record.id !== id) throw new Error("This staged update has changed. Refresh and try again.");
    try { unlinkSync(join(directory(dataDir), `${id}.zip`)); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw new Error("The private package file could not be removed."); }
    db.prepare("DELETE FROM settings WHERE key = ?").run(KEY);
    db.exec("COMMIT");
  } catch (error) { if (db.isTransaction) db.exec("ROLLBACK"); throw error; }
}
