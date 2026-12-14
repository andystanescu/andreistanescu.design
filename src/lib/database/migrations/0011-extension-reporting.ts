import type { DatabaseSync } from "node:sqlite";

/** Keep the existing reporting vocabulary when upgrading without Services installed. */
export function createExtensionReporting(db: DatabaseSync) {
  db.exec("CREATE TABLE IF NOT EXISTS extension_reporting (content_type TEXT PRIMARY KEY, extension_id TEXT NOT NULL, metadata_json TEXT NOT NULL)");
  const legacy = { contentType: "service", groupLabel: "Services", singularLabel: "Service", indexPath: "/services", indexLabel: "Services", actionDetail: "evidence_open", actionLabel: "Evidence selected", metricLabel: "Supporting evidence selected" };
  db.prepare("INSERT OR IGNORE INTO extension_reporting VALUES (?, ?, ?)").run("service", "services", JSON.stringify(legacy));
}
