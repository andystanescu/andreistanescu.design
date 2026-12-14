import type { DatabaseSync } from "node:sqlite";
import { migrateInsightsCategories, setInsightCategory } from "./migration";

type ContentRecord = Record<string, unknown>;
const text = (record: ContentRecord, key: string, fallback = "") => typeof record[key] === "string" ? record[key] as string : fallback;
const integer = (record: ContentRecord, key: string, fallback = 0) => typeof record[key] === "number" ? Math.round(record[key] as number) : fallback;

export function exportInsights(db: DatabaseSync): ContentRecord[] {
  return db.prepare(`SELECT slug, title, excerpt, body, published_at, scheduled_at, position, published,
    cover_image, thumbnail_image, category, author, tags, meta_title, meta_description, meta_keywords,
    canonical_url, og_image, no_index FROM insights ORDER BY position, id`).all() as ContentRecord[];
}

export function importInsights(db: DatabaseSync, records: readonly ContentRecord[]) {
  const upsert = db.prepare(`INSERT INTO insights
    (slug, title, excerpt, body, published_at, scheduled_at, position, published, cover_image, thumbnail_image,
     category, author, tags, meta_title, meta_description, meta_keywords, canonical_url, og_image, no_index)
    VALUES (${Array(19).fill("?").join(",")}) ON CONFLICT(slug) DO UPDATE SET
    title=excluded.title, excerpt=excluded.excerpt, body=excluded.body, published_at=excluded.published_at,
    scheduled_at=excluded.scheduled_at, position=excluded.position, published=excluded.published,
    cover_image=excluded.cover_image, thumbnail_image=excluded.thumbnail_image, category=excluded.category,
    author=excluded.author, tags=excluded.tags, meta_title=excluded.meta_title, meta_description=excluded.meta_description,
    meta_keywords=excluded.meta_keywords, canonical_url=excluded.canonical_url, og_image=excluded.og_image, no_index=excluded.no_index`);
  for (const record of records) {
    const slug = text(record, "slug").trim(); const title = text(record, "title").trim();
    if (!slug || !title) continue;
    upsert.run(slug, title, text(record, "excerpt"), text(record, "body"), text(record, "published_at"), text(record, "scheduled_at"), integer(record, "position"), integer(record, "published", 1), text(record, "cover_image"), text(record, "thumbnail_image"), text(record, "category"), text(record, "author", "Andrei Stanescu"), text(record, "tags"), text(record, "meta_title"), text(record, "meta_description"), text(record, "meta_keywords"), text(record, "canonical_url"), text(record, "og_image"), integer(record, "no_index"));
    const item = db.prepare("SELECT id FROM insights WHERE slug = ?").get(slug) as { id: number };
    setInsightCategory(db, item.id, text(record, "category"));
  }
}

export const insightsTransfer = {
  key: "insights", label: "Articles", description: "Published, scheduled and draft articles, including tags and metadata.", images: true,
  unavailableMessage: "Insights is not available on this installation.",
  importUnavailableMessage: "This file contains articles. Enable Insights before importing it; no content was imported.",
  location: "root" as const, missingMediaResultKey: "missingInsightMedia", exportRecords: exportInsights, importRecords: importInsights, afterCategoriesImport: migrateInsightsCategories,
  evidence: { type: "article", slugForId: (db: DatabaseSync, id: number) => (db.prepare("SELECT slug FROM insights WHERE id = ?").get(id) as { slug: string } | undefined)?.slug, idForSlug: (db: DatabaseSync, slug: string) => (db.prepare("SELECT id FROM insights WHERE slug = ?").get(slug) as { id: number } | undefined)?.id },
};
