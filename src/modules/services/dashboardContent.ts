import type { DatabaseSync } from "node:sqlite";
import type { DashboardContentLabel } from "../../platform/extensions/contract";

export function serviceDashboardLabels(db: DatabaseSync): DashboardContentLabel[] {
  const rows = db.prepare("SELECT slug, title FROM service_items").all() as Array<{ slug: string; title: string }>;
  return rows.map((item) => ({ path: `/services/${item.slug}`, title: item.title }));
}
