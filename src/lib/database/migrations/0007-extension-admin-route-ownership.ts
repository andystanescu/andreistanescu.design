import type { DatabaseSync } from "node:sqlite";

/** Keep extension route ownership when an extension is removed. */
export function createExtensionAdminRouteOwnership(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS extension_admin_route_owners (
    prefix TEXT PRIMARY KEY COLLATE NOCASE,
    extension_id TEXT NOT NULL
  )`);
}
