import type { DatabaseSync } from "node:sqlite";

export function insightSitemapPaths(db: DatabaseSync, now: string): string[] {
  const page = db.prepare("SELECT visible, no_index FROM pages WHERE slug = 'insights'").get() as { visible: number; no_index: number } | undefined;
  const articles = db.prepare("SELECT slug FROM insights WHERE published = 1 AND (scheduled_at = '' OR scheduled_at <= ?) AND no_index = 0").all(now) as { slug: string }[];
  return [...(page?.visible && !page.no_index ? ["/insights"] : []), ...articles.map(({ slug }) => `/insights/${encodeURIComponent(slug)}`)];
}
