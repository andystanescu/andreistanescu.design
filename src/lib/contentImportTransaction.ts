import type { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { basename, join, win32 } from "node:path";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";

type Asset = { filename?: unknown; content?: unknown };
type Entry = { filename: string; existed: boolean };
type Manifest = { id: string; entries: Entry[] };
const prefix = ".content-import-";

function validName(name: string) {
  return !!name && name !== "." && name !== ".." && !name.startsWith(prefix) && !/[\x00-\x1f\\/:*?"<>|]/.test(name) && basename(name) === name && win32.basename(name) === name && !/[. ]$/.test(name) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name);
}

/** Validate before starting any database or filesystem changes. */
export function validateImportAssets(value: unknown): Array<{ filename: string; content: string }> {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("The export contains an invalid asset list.");
  const names = new Set<string>();
  return value.map((asset: Asset) => {
    if (!asset || typeof asset !== "object" || typeof asset.filename !== "string" || !validName(asset.filename) || typeof asset.content !== "string") throw new Error("The export contains an invalid asset filename or content.");
    const key = asset.filename.toLowerCase();
    if (names.has(key)) throw new Error(`The export contains duplicate asset names: ${asset.filename}.`);
    names.add(key);
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(asset.content)) throw new Error(`The asset ${asset.filename} is not valid base64.`);
    return { filename: asset.filename, content: asset.content };
  });
}

function ensureCommitTable(db: DatabaseSync) {
  db.exec("CREATE TABLE IF NOT EXISTS content_import_commits (id TEXT PRIMARY KEY)");
}

function removeJournal(dir: string) { rmSync(dir, { recursive: true, force: true }); }
function finishJournal(dir: string, uploadsDir: string, id: string) {
  // Once restored or committed, never mistake an interrupted cleanup for an
  // incomplete import whose backups still need to be restored.
  const completed = join(uploadsDir, `${prefix}done-${id}`);
  renameSync(dir, completed);
  removeJournal(completed);
}

function restore(dir: string, uploadsDir: string, manifest: Manifest) {
  for (const entry of manifest.entries) {
    const destination = join(uploadsDir, entry.filename);
    if (entry.existed) copyFileSync(join(dir, "backup", entry.filename), destination);
    else rmSync(destination, { force: true });
  }
}

/** Recover journals under the database lock; committed imports only need cleanup. */
function recoverLocked(db: DatabaseSync, uploadsDir: string) {
  if (!existsSync(uploadsDir)) return;
  for (const entry of readdirSync(uploadsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith(prefix)) continue;
    const dir = join(uploadsDir, entry.name);
    if (entry.name.startsWith(`${prefix}done-`)) {
      removeJournal(dir);
      db.prepare("DELETE FROM content_import_commits WHERE id = ?").run(entry.name.slice(`${prefix}done-`.length));
      continue;
    }
    const manifestPath = join(dir, "manifest.json");
    if (!existsSync(manifestPath)) { removeJournal(dir); continue; }
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
    if (manifest.id !== entry.name.slice(prefix.length) || !Array.isArray(manifest.entries) || !manifest.entries.every((item) => typeof item.filename === "string" && validName(item.filename) && typeof item.existed === "boolean")) throw new Error("A content import recovery record is invalid. Restore it from backup before importing again.");
    const committed = db.prepare("SELECT 1 FROM content_import_commits WHERE id = ?").get(manifest.id);
    if (!committed) restore(dir, uploadsDir, manifest);
    finishJournal(dir, uploadsDir, manifest.id);
    if (committed) db.prepare("DELETE FROM content_import_commits WHERE id = ?").run(manifest.id);
  }
}

export function recoverContentImports(db: DatabaseSync, uploadsDir: string) {
  db.exec("BEGIN IMMEDIATE");
  try { ensureCommitTable(db); recoverLocked(db, uploadsDir); db.exec("COMMIT"); }
  catch (error) { if (db.isTransaction) db.exec("ROLLBACK"); throw error; }
}

/** Keep the callback synchronous so no other request can use the connection mid-transaction. */
export function runContentImport<T>(db: DatabaseSync, uploadsDir: string, assets: Array<{ filename: string; content: string }>, applyContent: () => T, onStep?: (step: string, filename?: string) => void): T {
  db.exec("BEGIN IMMEDIATE");
  let dir = "";
  let manifest: Manifest | undefined;
  let promoted = false;
  let committed = false;
  try {
    ensureCommitTable(db);
    recoverLocked(db, uploadsDir);
    if (assets.length) {
      mkdirSync(uploadsDir, { recursive: true });
      const journalId = randomUUID();
      dir = join(uploadsDir, `${prefix}${journalId}`);
      mkdirSync(dir);
      mkdirSync(join(dir, "staged"));
      mkdirSync(join(dir, "backup"));
      const entries: Entry[] = [];
      for (const asset of assets) {
        const destination = join(uploadsDir, asset.filename);
        const existed = existsSync(destination);
        if (existed && !lstatSync(destination).isFile()) throw new Error(`The existing asset ${asset.filename} is not a regular file.`);
        writeFileSync(join(dir, "staged", asset.filename), Buffer.from(asset.content, "base64"), { flag: "wx" });
        if (existed) copyFileSync(destination, join(dir, "backup", asset.filename));
        entries.push({ filename: asset.filename, existed });
      }
      manifest = { id: journalId, entries };
      writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest), { flag: "wx" });
    }
    const result = applyContent();
    if (manifest) {
      promoted = true;
      for (const entry of manifest.entries) {
        renameSync(join(dir, "staged", entry.filename), join(uploadsDir, entry.filename));
        onStep?.("promoted", entry.filename);
      }
      db.prepare("INSERT INTO content_import_commits(id) VALUES (?)").run(manifest.id);
    }
    onStep?.("before-commit");
    db.exec("COMMIT");
    committed = true;
    onStep?.("after-commit");
    if (dir && manifest) {
      try { finishJournal(dir, uploadsDir, manifest.id); db.prepare("DELETE FROM content_import_commits WHERE id = ?").run(manifest.id); }
      catch { /* Recovery removes committed journals on the next startup. */ }
    }
    return result;
  } catch (error) {
    if (!committed) {
      try {
        if (dir && manifest && promoted) restore(dir, uploadsDir, manifest);
        if (dir && manifest) finishJournal(dir, uploadsDir, manifest.id);
        else if (dir) removeJournal(dir);
      } catch (restoreError) {
        if (db.isTransaction) db.exec("ROLLBACK");
        throw new Error(`Import failed and recovery needs attention: ${restoreError instanceof Error ? restoreError.message : String(restoreError)}`, { cause: error });
      }
      if (db.isTransaction) db.exec("ROLLBACK");
    }
    throw error;
  }
}
