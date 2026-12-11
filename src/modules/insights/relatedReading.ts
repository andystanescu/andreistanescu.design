import type { DatabaseSync } from "node:sqlite";
import type { RelatedReadingContent } from "../../platform/extensions/contract";

export function listRelatedArticles(db: DatabaseSync, now: string): RelatedReadingContent[] {
  return db.prepare("SELECT slug, title, body, thumbnail_image FROM insights WHERE published = 1 AND (scheduled_at = '' OR scheduled_at <= ?) ORDER BY position ASC, id ASC").all(now) as RelatedReadingContent[];
}

export function findRelatedArticle(db: DatabaseSync, slug: string, now: string): RelatedReadingContent | undefined {
  let decoded = slug;
  try { decoded = decodeURIComponent(slug); } catch { /* Keep the original slug. */ }
  return db.prepare("SELECT slug, title, body, thumbnail_image FROM insights WHERE slug = ? AND published = 1 AND (scheduled_at = '' OR scheduled_at <= ?)").get(decoded, now) as RelatedReadingContent | undefined;
}
