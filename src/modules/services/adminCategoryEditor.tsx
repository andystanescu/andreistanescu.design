import type { DatabaseSync } from "node:sqlite";
import { CategoryServiceEditor } from "@/modules/services/adminComponents/CategoryServiceEditor/CategoryServiceEditor";
import { getServiceTemplate, type ServiceItem } from "@/modules/services/serviceItems";

export function servicesCategoryEditor(db: DatabaseSync, categoryId: number) {
  const service = db.prepare("SELECT * FROM service_items WHERE category_id = ?").get(categoryId) as ServiceItem | undefined;
  return {
    title: "Edit category & service",
    hasService: Boolean(service),
    controls: <CategoryServiceEditor service={service ? { ...service } : null} initialTemplate={service ? getServiceTemplate(service) : "custom"} />,
  };
}
