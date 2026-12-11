import type { DatabaseSync } from "node:sqlite";

export function insightTagValues(db: DatabaseSync): string[] {
  return (db.prepare("SELECT tags FROM insights").all() as Array<{ tags: string }>).map((row) => row.tags);
}
