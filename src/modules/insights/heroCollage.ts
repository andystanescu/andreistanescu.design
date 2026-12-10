import type { DatabaseSync } from "node:sqlite";
import type { HeroCollageItem } from "../../platform/extensions/contract";

export function insightHeroCollageItems(db: DatabaseSync, now: string): HeroCollageItem[] {
  const rows = db.prepare("SELECT slug, title, thumbnail_image, cover_image FROM insights WHERE published = 1 AND (scheduled_at = '' OR scheduled_at <= ?) ORDER BY position ASC, id ASC LIMIT 3").all(now) as { slug: string; title: string; thumbnail_image: string; cover_image: string }[];
  return rows.map((row) => ({ kind: "insight", slug: row.slug, title: row.title, image: row.thumbnail_image || row.cover_image })).filter((item) => item.image);
}
