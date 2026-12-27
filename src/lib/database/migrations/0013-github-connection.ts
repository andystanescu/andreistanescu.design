import type { DatabaseSync } from "node:sqlite";

export function createGithubConnection(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS github_connection (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    installation INTEGER NOT NULL,
    repository INTEGER NOT NULL,
    name TEXT NOT NULL,
    branch TEXT NOT NULL
  )`);
}
