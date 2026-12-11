import type { DatabaseSync } from "node:sqlite";
import type { HomepageEvidenceOption } from "../../platform/extensions/contract";

export function insightHomepageEvidence(db: DatabaseSync, now: string): HomepageEvidenceOption[] {
  const articles = db.prepare("SELECT id, slug, title FROM insights WHERE published = 1 AND (scheduled_at = '' OR scheduled_at <= ?) ORDER BY position, id").all(now) as Array<{ id: number; slug: string; title: string }>;
  return articles.map((item) => ({ id: item.id, type: "article", title: item.title, href: `/insights/${encodeURIComponent(item.slug)}` }));
}
