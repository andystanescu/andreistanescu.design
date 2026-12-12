import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

/** Use the active connection during startup; other workers read the same database. */
export function extensionPreferenceEnabled(id: string): boolean {
  const globalDb = (globalThis as unknown as { __conscept_db?: DatabaseSync }).__conscept_db;
  let temporary: DatabaseSync | undefined;
  try {
    const folder = process.env.NEXT_PHASE === "phase-production-build" ? join(tmpdir(), "conscept-build-data") : process.env.DATA_DIR?.trim() || join(process.cwd(), "data");
    const path = join(folder, "conscept.db");
    if (!globalDb && !existsSync(path)) return true;
    const db = globalDb ?? (temporary = new DatabaseSync(path, { readOnly: true }));
    const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(`extension_enabled_${id}`) as { value: string } | undefined;
    return row?.value !== "0";
  } catch (error) {
    // A fresh database has no settings table until its first migration.
    if (error instanceof Error && /no such table: settings/i.test(error.message)) return true;
    throw error;
  } finally { temporary?.close(); }
}
