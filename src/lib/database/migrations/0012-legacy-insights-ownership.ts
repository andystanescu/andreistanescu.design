import type { DatabaseSync } from "node:sqlite";

/** Preserve legacy Insights links when upgrading without the extension installed. */
export function preserveLegacyInsightsOwnership(db: DatabaseSync) {
  const hasArticles = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'insights'").get();
  const legacyPage = db.prepare(`SELECT 1 FROM pages WHERE slug = 'insights' AND eyebrow = 'insights'
    AND title = 'Insights' AND body = ?`).get("<p>Writing on design systems, product architecture, and AI-enabled design operations.</p>");
  if (!hasArticles && !legacyPage) return;
  db.prepare("INSERT OR IGNORE INTO extension_page_owners (slug, extension_id) VALUES ('insights', 'insights')").run();
  db.prepare("INSERT OR IGNORE INTO extension_destination_owners (kind, destination, extension_id) VALUES ('route', '/insights', 'insights')").run();
  for (const prefix of ["/admin/insights", "/api/admin/insights"]) {
    db.prepare("INSERT OR IGNORE INTO extension_admin_route_owners (prefix, extension_id) VALUES (?, 'insights')").run(prefix);
  }
}
