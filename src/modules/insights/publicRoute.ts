import type { DatabaseSync } from "node:sqlite";
import { ukDateTimeValue } from "@/lib/dateUtils";

/** Match the public page and article publication checks before streaming. */
export function insightPublicRouteExists(db: DatabaseSync, pathname: string, context?: { authenticatedPreview: boolean }): boolean | undefined {
  if (pathname === "/insights" || pathname === "/insights/") {
    return Boolean(db.prepare("SELECT 1 FROM pages WHERE slug = 'insights' AND visible = 1").get());
  }
  if (!pathname.startsWith("/insights/")) return undefined;
  const match = /^\/insights\/([^/]+)\/?$/.exec(pathname);
  if (!match) return false;
  let slug: string;
  try { slug = decodeURIComponent(match[1]); } catch { return false; }
  if (context?.authenticatedPreview) return Boolean(db.prepare("SELECT 1 FROM insights WHERE slug = ?").get(slug));
  return Boolean(db.prepare("SELECT 1 FROM insights WHERE slug = ? AND published = 1 AND (scheduled_at = '' OR scheduled_at <= ?)").get(slug, ukDateTimeValue()));
}
