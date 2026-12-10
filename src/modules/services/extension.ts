import type { PlatformExtension } from "@/platform/extensions/contract";
import { servicesAvailable } from "@/lib/features";
import { migrateServiceCategories, migrateServicesColumns, migrateServicesSchema } from "./migration";
import { updateServiceCategory, reorderServiceCategories, prepareServiceCategoryDeletion } from "./categoryHooks";
import { seedServices } from "./seed";

export const servicesExtension: PlatformExtension = {
  id: "services",
  contractVersion: 1,
  isEnabled: servicesAvailable,
  navigation: {
    pageSlugs: ["services"],
    footer: {
      settingKey: "footer_show_services",
      title: "Services",
      indexLink: { label: "Services", href: "/services" },
      links: (db) => (db.prepare("SELECT s.slug, c.name AS title FROM service_items s JOIN categories c ON c.id = s.category_id WHERE s.published = 1 AND s.service_enabled = 1 ORDER BY s.position ASC").all() as { slug: string; title: string }[]).map(({ slug, title }) => ({ label: title, href: `/services/${slug}` })),
    },
  },
  categories: { updated: updateServiceCategory, reordered: reorderServiceCategories, beforeDelete: prepareServiceCategoryDeletion, editRequest: async (request, context) => (await import("./categoryEditorRoute")).POST(request, context) },
  migrations: { preSchema: migrateServicesSchema, afterCoreSchema: migrateServicesColumns, beforeCategories: seedServices, afterCategories: migrateServiceCategories },
};
