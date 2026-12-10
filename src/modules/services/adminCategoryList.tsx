import type { CategoryListProvider } from "@/platform/extensions/categoryList";
import { AdminTabs } from "@/components/admin/AdminTabs/AdminTabs";
import { ServiceToggle } from "@/components/admin/ServiceToggle/ServiceToggle";
import { SERVICES_TABS } from "@/app/admin/(dashboard)/adminTabs";
import { getServiceCategoryListData } from "./categoryListData";

export const servicesCategoryList: CategoryListProvider = (db, categories, insightsEnabled) => {
  const services = new Map(getServiceCategoryListData(db).map((service) => [service.category_id, service]));
  return {
    title: "Categories & services",
    description: `Every entry is available to case studies${insightsEnabled ? " and articles" : ""}. Turn on a dedicated service to show it on the Services page; switching it off keeps its page content and category assignments.`,
    tabs: <AdminTabs embedded tabs={SERVICES_TABS} active="/admin/categories" />,
    rows: Object.fromEntries(categories.map((category) => {
      const service = services.get(category.id);
      const enabled = Boolean(service?.service_enabled && service.published);
      return [category.id, {
        badge: enabled && service?.show_on_homepage ? <span className="body-small" style={{ color: "var(--text-accent)", marginLeft: "var(--space-150)" }}>on homepage</span> : undefined,
        detail: enabled && service?.slug ? `/services/${service.slug}` : "Category only",
        controls: <ServiceToggle categoryId={category.id} enabled={enabled} name={category.name} />,
        hasService: Boolean(service),
        editTitle: "Edit category and service",
      }];
    })),
  };
};
