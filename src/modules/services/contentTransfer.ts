import type { DatabaseSync } from "node:sqlite";

type ContentRecord = Record<string, unknown>;
function text(record: ContentRecord, key: string, fallback = "") { return typeof record[key] === "string" ? record[key] : fallback; }
function integer(record: ContentRecord, key: string, fallback = 0) { return typeof record[key] === "number" ? Math.round(record[key] as number) : fallback; }

export function exportServices(db: DatabaseSync): Record<string, unknown>[] {
  return db.prepare("SELECT s.*, c.name AS category_name FROM service_items s JOIN categories c ON c.id = s.category_id ORDER BY s.position, s.id").all() as Record<string, unknown>[];
}

/** The caller owns the transaction and staged-file recovery. */
export function importServices(db: DatabaseSync, records: readonly ContentRecord[]) {
  for (const record of records) {
    const slug = text(record, "slug").trim();
    const title = (text(record, "category_name") || text(record, "title")).trim();
    if (!slug || !title) throw new Error("A service in the export is missing its URL or category name.");
    const bySlug = db.prepare("SELECT id, category_id FROM service_items WHERE slug = ?").get(slug) as { id: number; category_id: number } | undefined;
    const namedCategory = db.prepare("SELECT category_id FROM category_legacy_names WHERE name = ? COLLATE NOCASE").get(title) as { category_id: number } | undefined;
    if (bySlug && namedCategory && bySlug.category_id !== namedCategory.category_id) throw new Error(`Service ${slug} belongs to a different category.`);
    let categoryId = namedCategory?.category_id ?? bySlug?.category_id;
    if (!categoryId) {
      const known = db.prepare("SELECT category_id FROM category_legacy_names WHERE name = ? COLLATE NOCASE").get(title) as { category_id: number } | undefined;
      categoryId = known?.category_id;
      if (!categoryId) {
        const created = db.prepare("INSERT INTO categories(name, description, position) VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM categories))").run(title, text(record, "description"));
        categoryId = Number(created.lastInsertRowid);
        db.prepare("INSERT INTO category_legacy_names(name, category_id) VALUES (?, ?)").run(title, categoryId);
      }
    }
    const byCategory = db.prepare("SELECT id FROM service_items WHERE category_id = ?").get(categoryId) as { id: number } | undefined;
    if (bySlug && byCategory && bySlug.id !== byCategory.id) throw new Error(`Service ${slug} conflicts with an existing category.`);
    const serviceId = bySlug?.id ?? byCategory?.id;
    const values = [slug, title, text(record, "description"), text(record, "icon"), text(record, "body"), integer(record, "show_on_homepage"), integer(record, "position"), integer(record, "published", 1), text(record, "card_size", "standard"), integer(record, "service_enabled", integer(record, "published", 1)), categoryId, text(record, "template_key"), text(record, "hero_lead"), text(record, "hero_description"), text(record, "section_content", "{}"), text(record, "section_settings", "{}")] as const;
    if (serviceId) db.prepare(`UPDATE service_items SET slug=?, title=?, description=?, icon=?, body=?, show_on_homepage=?, position=?, published=?, card_size=?, service_enabled=?, category_id=?, template_key=?, hero_lead=?, hero_description=?, section_content=?, section_settings=? WHERE id=?`).run(...values, serviceId);
    else db.prepare(`INSERT INTO service_items (slug, title, description, icon, body, show_on_homepage, position, published, card_size, service_enabled, category_id, template_key, hero_lead, hero_description, section_content, section_settings) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(...values);
  }
}
