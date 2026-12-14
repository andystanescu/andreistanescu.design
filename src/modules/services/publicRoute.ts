import type { DatabaseSync } from "node:sqlite";

/** Match the public detail query, including the category join and publication state. */
export function servicePublicRouteExists(db: DatabaseSync, pathname: string): boolean | undefined {
  if (pathname === "/services" || pathname === "/services/") return true;
  if (!pathname.startsWith("/services/")) return undefined;
  const match = /^\/services\/([^/]+)\/?$/.exec(pathname);
  if (!match) return false;
  let slug: string;
  try { slug = decodeURIComponent(match[1]); } catch { return false; }
  return Boolean(db.prepare("SELECT 1 FROM service_items s JOIN categories c ON c.id = s.category_id WHERE s.slug = ? AND s.published = 1 AND s.service_enabled = 1").get(slug));
}
