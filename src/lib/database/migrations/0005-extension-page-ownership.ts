import type { DatabaseSync } from "node:sqlite";

/** Legacy page ownership survives even when an add-on is no longer installed. */
export function createExtensionPageOwnership(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS extension_page_owners (
    slug TEXT PRIMARY KEY,
    extension_id TEXT NOT NULL
  );`);
  db.prepare("INSERT OR IGNORE INTO extension_page_owners (slug, extension_id) VALUES (?, ?)").run("services", "services");
}
