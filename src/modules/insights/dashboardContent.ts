import type { DatabaseSync } from "node:sqlite";
import type { DashboardContentLabel } from "../../platform/extensions/contract";

export function insightDashboardLabels(db: DatabaseSync): DashboardContentLabel[] {
  const rows = db.prepare("SELECT id, slug, title FROM insights ORDER BY id DESC").all() as Array<{ id: number; slug: string; title: string }>;
  return rows.map((item) => ({ path: `/insights/${item.slug}`, title: item.title, editHref: `/admin/insights/${item.id}` }));
}
