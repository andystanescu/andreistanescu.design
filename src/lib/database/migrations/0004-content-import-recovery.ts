import type { DatabaseSync } from "node:sqlite";

export function createContentImportRecovery(db: DatabaseSync) {
  db.exec("CREATE TABLE IF NOT EXISTS content_import_commits (id TEXT PRIMARY KEY)");
}
