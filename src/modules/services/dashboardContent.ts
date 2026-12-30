import type { DatabaseSync } from "node:sqlite";
import type { DashboardContentLabel, OpportunityInventory } from "../../platform/extensions/contract";

export function serviceDashboardLabels(db: DatabaseSync): DashboardContentLabel[] {
  const rows = db.prepare("SELECT slug, title FROM service_items").all() as Array<{ slug: string; title: string }>;
  return rows.map((item) => ({ path: `/services/${item.slug}`, title: item.title }));
}

export const serviceOpportunityInventory: OpportunityInventory = {
  contentType: "service",
  table: "service_items",
  accessColumns: ["service_enabled","category_id"],
  pages(db) {
    const rows = db.prepare(`SELECT s.id, '/services/' || s.slug AS path, c.name AS title
      FROM service_items s JOIN categories c ON c.id=s.category_id
      WHERE s.published=1 AND s.service_enabled=1`).all() as
      Array<{ id: number; path: string; title: string; scheduledAt?: string }>;
    return rows.map(row => ({ ...row, protected: false }));
  },
};
