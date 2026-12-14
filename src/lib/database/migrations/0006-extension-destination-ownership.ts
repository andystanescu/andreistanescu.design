import type { DatabaseSync } from "node:sqlite";

/** Retain claims even if their extension is later removed. */
export function createExtensionDestinationOwnership(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS extension_destination_owners (
    kind TEXT NOT NULL CHECK(kind IN ('route', 'anchor')),
    destination TEXT NOT NULL COLLATE NOCASE,
    extension_id TEXT NOT NULL,
    PRIMARY KEY(kind, destination)
  )`);
}
