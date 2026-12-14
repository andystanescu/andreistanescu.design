import type { DatabaseSync } from "node:sqlite";

/** Preserve the legacy Insights safeguard when upgrading an existing database. */
export function createExtensionCategoryGuards(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS extension_category_guards (
    extension_id TEXT PRIMARY KEY, data_table TEXT NOT NULL, relation_table TEXT NOT NULL,
    category_column TEXT NOT NULL, migration_setting TEXT NOT NULL, message TEXT NOT NULL
  )`);
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='insights'").get()) {
    db.prepare("INSERT OR IGNORE INTO extension_category_guards VALUES (?, ?, ?, ?, ?, ?)").run("insights", "insights", "insight_categories", "category_id", "insights_categories_v1", "Stored article content may reference this category. Enable Insights to review before deleting.");
  }
}
