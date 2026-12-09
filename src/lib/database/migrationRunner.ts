import type { DatabaseSync } from "node:sqlite";

/** The caller owns the transaction; failed migrations and markers roll back together. */
export function runCoreMigration(db: DatabaseSync, version: number, name: string, apply: (db: DatabaseSync) => void) {
  const existing = db.prepare("SELECT name FROM core_schema_migrations WHERE version = ?").get(version) as { name: string } | undefined;
  if (existing) {
    if (existing.name !== name) throw new Error(`Core migration ${version} does not match the recorded migration.`);
    return;
  }
  apply(db);
  db.prepare("INSERT INTO core_schema_migrations (version, name) VALUES (?, ?)").run(version, name);
}

export function ensureMigrationTable(db: DatabaseSync) {
  db.exec("CREATE TABLE IF NOT EXISTS core_schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT (datetime('now')))");
}
