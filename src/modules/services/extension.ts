import type { PlatformExtension } from "@/platform/extensions/contract";
import { servicesAvailable } from "@/lib/features";
import { migrateServiceCategories, migrateServicesColumns, migrateServicesSchema } from "./migration";
import { updateServiceCategory, reorderServiceCategories, prepareServiceCategoryDeletion } from "./categoryHooks";
import { seedServices } from "./seed";
import { exportServices, importServices } from "./contentTransfer";
import { serviceDashboardLabels } from "./dashboardContent";
import { servicesExtensionInventory } from "./extensionInventory";

export const servicesExtension: PlatformExtension = {
  id: "services",
  contractVersion: 1,
  listing: { name: "Services", description: "Service pages and the content specific to each service.", icon: "admin-services", manage: { label: "Manage services", href: "/admin/categories" }, preview: "/services", inventory: servicesExtensionInventory },
  isEnabled: servicesAvailable,
  adminNavigation: [{ group: "Content", label: "Services", href: "/admin/categories", icon: "admin-services", replaceHref: "/admin/categories" }],
  dashboardContentLabels: serviceDashboardLabels,
  homepageSections: [{ key: "services", label: "Services", groupWith: ["approach"], groupingNote: "Services and Approach stay together at the position of whichever comes first in the list. Their order follows the list." }],
  transfer: {
    key: "services",
    label: "Services",
    description: "Service extensions, dedicated pages and their content and layouts.",
    images: true,
    unavailableMessage: "Services is not available on this installation.",
    importUnavailableMessage: "This file contains service content. Enable Services before importing it; no content was imported.",
    exportRecords: exportServices,
    importRecords: importServices,
  },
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
