import type { DatabaseSync } from "node:sqlite";

/** Retain the original Services thresholds for installations without the add-on. */
export function createExtensionEngagementRules(db: DatabaseSync) {
  db.exec("CREATE TABLE IF NOT EXISTS extension_engagement_rules (content_type TEXT PRIMARY KEY, extension_id TEXT NOT NULL, rule_json TEXT NOT NULL)");
  const legacy = { contentType: "service", engagedAttention: 45, engagedDepth: 60, engagedAlternateAttention: 90, engagedAlternateInteractions: 1, deepAttention: 120, deepDepth: 75, deepInteractions: 1 };
  db.prepare("INSERT OR IGNORE INTO extension_engagement_rules VALUES (?, ?, ?)").run("service", "services", JSON.stringify(legacy));
}
