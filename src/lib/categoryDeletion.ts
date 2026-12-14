import type { DatabaseSync } from "node:sqlite";
import { protectRetainedCategoryData } from "../platform/extensions/categoryGuards.ts";

/** Caller owns the transaction. Case studies and articles themselves are retained. */
export function deleteCategory(db: DatabaseSync, categoryId: number) {
  const category = db.prepare("SELECT id FROM categories WHERE id = ?").get(categoryId);
  if (!category) return false;
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='extension_category_guards'").get()) {
    const reason = protectRetainedCategoryData(db, [], categoryId);
    if (reason) throw new Error(reason);
  }
  db.prepare(`UPDATE case_studies SET category = COALESCE((
    SELECT c.name FROM case_study_categories sc JOIN categories c ON c.id = sc.category_id
    WHERE sc.case_study_id = case_studies.id AND sc.category_id <> ?
    ORDER BY sc.position, sc.category_id LIMIT 1
  ), '') WHERE EXISTS (
    SELECT 1 FROM category_legacy_names aliases WHERE aliases.category_id = ? AND aliases.name = TRIM(case_studies.category) COLLATE NOCASE
  )`).run(categoryId, categoryId);
  db.prepare("DELETE FROM case_study_categories WHERE category_id = ?").run(categoryId);
  db.prepare("DELETE FROM pending_case_study_categories WHERE category_id = ?").run(categoryId);
  db.prepare("DELETE FROM category_legacy_names WHERE category_id = ?").run(categoryId);
  db.prepare("DELETE FROM categories WHERE id = ?").run(categoryId);
  return true;
}

