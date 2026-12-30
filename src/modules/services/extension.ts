import type { PlatformExtension } from "@/platform/extensions/contract";
import { servicesAvailable } from "@/lib/features";
import { migrateServiceCategories, migrateServicesColumns, migrateServicesSchema } from "./migration";
import { updateServiceCategory, reorderServiceCategories, prepareServiceCategoryDeletion, serviceCategoryGuard } from "./categoryHooks";
import { exportServices, importServices } from "./contentTransfer";
import { serviceDashboardLabels, serviceOpportunityInventory } from "./dashboardContent";
import { servicesExtensionInventory } from "./extensionInventory";
import { serviceSitemapPaths } from "./sitemap";
import { servicePublicRouteExists } from "./publicRoute";

export const servicesExtension: PlatformExtension = {
  id: "services",
  contractVersion: 1,
  designSystem: {
    sources: {
      cards: ["src/modules/services/components/ServiceIndexItem/ServiceIndexItem.tsx", "src/modules/services/components/ServiceIndexItem/ServiceIndexItem.module.css"],
      icons: ["src/modules/services/components/LatticeBenefitIcon/LatticeBenefitIcon.tsx"],
      layouts: ["src/modules/services/components/ServiceSection/ServiceSection.tsx", "src/modules/services/components/ServiceSection/ServiceSection.module.css", "src/modules/services/pages/ServiceDetailPage.tsx", "src/modules/services/pages/service-detail.module.css"],
      "admin-editors": ["src/modules/services/adminComponents/CategoryServiceEditor/CategoryServiceEditor.tsx", "src/modules/services/adminComponents/ServiceToggle/ServiceToggle.tsx"],
    },
    examples: async (section) => (await import("./designSystem")).serviceDesignSystemExamples(section),
  },
  listing: { name: "Services", description: "Service pages and the content specific to each service.", icon: "admin-services", manage: { label: "Manage services", href: "/admin/categories" }, preview: "/services", inventory: servicesExtensionInventory },
  isEnabled: servicesAvailable,
  analytics: { pathPrefix: "/services", indexType: "services_index", detailType: "service", action: { attribute: "data-service-evidence", detail: "evidence_open" }, engagement: { contentType: "service", engagedAttention: 45, engagedDepth: 60, engagedAlternateAttention: 90, engagedAlternateInteractions: 1, deepAttention: 120, deepDepth: 75, deepInteractions: 1 }, reporting: { contentType: "service", groupLabel: "Services", singularLabel: "Service", indexPath: "/services", indexLabel: "Services", actionDetail: "evidence_open", actionLabel: "Evidence selected", metricLabel: "Supporting evidence selected" } },
  adminRoutePrefixes: ["/admin/services", "/api/admin/services"],
  homepageDestinations: { routePrefixes: ["/services"], anchors: ["services"] },
  publicRouteExists: servicePublicRouteExists,
  sitemapPaths: serviceSitemapPaths,
  adminNavigation: [{ group: "Content", label: "Services", href: "/admin/categories", icon: "admin-services", replaceHref: "/admin/categories" }],
  opportunityInventory: serviceOpportunityInventory,
  dashboardContentLabels: serviceDashboardLabels,
  homepageSections: [{ key: "services", label: "Services", groupWith: ["approach"], groupingNote: "Services and Approach stay together at the position of whichever comes first in the list. Their order follows the list." }],
  publicSections: [{ key: "services", load: async () => (await import("./sections/Services/Services")).Services }],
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
  categories: {
    admin: {
      loadEditor: async () => (await import("./adminCategoryEditor")).servicesCategoryEditor,
      loadList: async () => (await import("./adminCategoryList")).servicesCategoryList,
    },
    updated: updateServiceCategory, reordered: reorderServiceCategories, beforeDelete: prepareServiceCategoryDeletion, retainedDataGuard: serviceCategoryGuard, editRequest: async (request, context) => (await import("./categoryEditorRoute")).POST(request, context),
    toggleDedicatedPageRequest: async (request, context) => (await import("./categoryToggleRoute")).POST(request, context),
  },
  migrations: { preSchema: migrateServicesSchema, afterCoreSchema: migrateServicesColumns, afterCategories: migrateServiceCategories },
};
