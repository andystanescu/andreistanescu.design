import type { DatabaseSync } from "node:sqlite";

/** Preserve service data on installations upgraded without the Services extension. */
export function preserveLegacyServicesCategoryGuard(db: DatabaseSync) {
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='service_items'").get()) {
    db.prepare("INSERT OR IGNORE INTO extension_category_guards VALUES (?, ?, ?, ?, ?, ?)").run("services", "service_items", "service_items", "category_id", "", "This category has stored service content. Enable Services to review and delete it.");
  }
}
