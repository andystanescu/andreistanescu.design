import type { AdminNavigationItem, PlatformExtension } from "./contract";
export type AdminNavItem = { label: string; href: string; icon: string };
export type AdminNavGroup = { label: string; items: AdminNavItem[] };
const BASE: AdminNavGroup[] = [
  { label: "", items: [{ label: "Dashboard", href: "/admin", icon: "admin-dashboard" }, { label: "Site identity", href: "/admin/site-identity", icon: "admin-site-identity" }, { label: "Navigation", href: "/admin/pages", icon: "admin-navigation" }] },
  { label: "Pages", items: [{ label: "Homepage", href: "/admin/homepage", icon: "admin-homepage" }, { label: "About me", href: "/admin/about", icon: "admin-about-page" }, { label: "Contact", href: "/admin/contact", icon: "network-mail" }, { label: "Privacy policy", href: "/admin/privacy", icon: "admin-privacy-policy" }, { label: "Terms of service", href: "/admin/terms", icon: "admin-terms-of-service" }] },
  { label: "Content", items: [{ label: "Categories", href: "/admin/categories", icon: "admin-services" }, { label: "Approach steps", href: "/admin/approach-steps", icon: "admin-approach-steps" }, { label: "Testimonials", href: "/admin/testimonials", icon: "admin-about-page" }, { label: "Case studies", href: "/admin/case-studies", icon: "admin-case-studies" }] },
  { label: "System", items: [{ label: "Extensions", href: "/admin/extensions", icon: "admin-services" }, { label: "Content transfer", href: "/admin/content-transfer", icon: "admin-content-transfer" }, { label: "Submissions", href: "/admin/submissions", icon: "admin-submissions" }] },
];
export function composeAdminNavigation(extensions: readonly PlatformExtension[]): AdminNavGroup[] {
  const groups = BASE.map((group) => ({ ...group, items: group.items.map((item) => ({ ...item })) }));
  for (const extension of extensions) if (extension.isEnabled()) for (const contribution of extension.adminNavigation ?? []) {
    const group = groups.find((item) => item.label === contribution.group);
    if (!group) continue;
    const { label, href, icon, replaceHref }: AdminNavigationItem = contribution;
    const index = replaceHref ? group.items.findIndex((item) => item.href === replaceHref) : -1;
    if (index >= 0) group.items[index] = { label, href, icon };
    else if (!group.items.some((item) => item.href === href)) group.items.push({ label, href, icon });
  }
  return groups;
}
