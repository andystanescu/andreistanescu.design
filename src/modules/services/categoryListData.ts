import type { DatabaseSync } from "node:sqlite";

export type ServiceCategoryListData = { category_id: number; slug: string; service_enabled: number; published: number; show_on_homepage: number };

export function getServiceCategoryListData(db: DatabaseSync): ServiceCategoryListData[] {
  return db.prepare("SELECT category_id, slug, service_enabled, published, show_on_homepage FROM service_items WHERE category_id IS NOT NULL").all() as ServiceCategoryListData[];
}
