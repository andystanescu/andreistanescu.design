import type { DatabaseSync } from "node:sqlite";
import type { DashboardContentLabel, OpportunityInventory } from "../../platform/extensions/contract";

export function insightDashboardLabels(db: DatabaseSync): DashboardContentLabel[] {
  const rows = db.prepare("SELECT id, slug, title FROM insights ORDER BY id DESC").all() as Array<{ id: number; slug: string; title: string }>;
  return rows.map((item) => ({ path: `/insights/${item.slug}`, title: item.title, editHref: `/admin/insights/${item.id}` }));
}

export const insightOpportunityInventory: OpportunityInventory = {
  contentType: "article",
  table: "insights",
  accessColumns: ["scheduled_at"],
  pages(db) {
    const rows = db.prepare(`SELECT id, '/insights/' || slug AS path, title, scheduled_at AS scheduledAt
      FROM insights WHERE published=1`).all() as
      Array<{ id: number; path: string; title: string; scheduledAt?: string }>;
    return rows.map(row => ({ ...row, protected: false }));
  },
};
