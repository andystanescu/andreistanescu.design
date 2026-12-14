import type { DatabaseSync } from "node:sqlite";

export function serviceSitemapPaths(db: DatabaseSync): string[] {
  const page = db.prepare("SELECT visible, no_index FROM pages WHERE slug = 'services'").get() as { visible: number; no_index: number } | undefined;
  const services = db.prepare("SELECT s.slug FROM service_items s JOIN categories c ON c.id = s.category_id WHERE s.published = 1 AND s.service_enabled = 1").all() as { slug: string }[];
  return [...(page?.visible && !page.no_index ? ["/services"] : []), ...services.map(({ slug }) => `/services/${encodeURIComponent(slug)}`)];
}
