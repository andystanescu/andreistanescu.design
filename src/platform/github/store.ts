import type { DatabaseSync } from "node:sqlite";
import type { Connection } from "./client";

export function readConnection(db: DatabaseSync) {
  return db.prepare("SELECT installation, repository, name, branch FROM github_connection WHERE id=1").get() as Connection | undefined;
}

export function saveConnection(db: DatabaseSync, connection: Connection | null) {
  if (!connection) {
    db.prepare("DELETE FROM github_connection WHERE id=1").run();
    return;
  }
  const { installation, repository, name, branch } = connection;
  db.prepare("INSERT OR REPLACE INTO github_connection (id, installation, repository, name, branch) VALUES (1, ?, ?, ?, ?)")
    .run(installation, repository, name, branch);
}
