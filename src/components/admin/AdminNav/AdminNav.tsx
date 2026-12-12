"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import type { AdminNavGroup } from "@/platform/extensions/adminNavigation";
import styles from "./AdminNav.module.css";

const NESTED_UNDER: Record<string, string> = { "/admin/about-philosophy": "/admin/about", "/admin/about-highlights": "/admin/about", "/admin/services/settings": "/admin/categories" };
function mobileGroups(groups: AdminNavGroup[]) { return [{ label: "Site", items: (groups.find((group) => group.label === "")?.items ?? []).filter((item) => item.href !== "/admin") }, ...groups.filter((group) => group.label)]; }
export function adminLocation(pathname: string, groups: AdminNavGroup[]) {
  const effectivePath = NESTED_UNDER[pathname] ?? pathname;
  for (const group of mobileGroups(groups)) {
    const item = group.items.find((entry) => effectivePath === entry.href || effectivePath.startsWith(`${entry.href}/`));
    if (item) return { group: group.label, label: item.label };
  }
  return { group: "Admin", label: pathname.startsWith("/admin/design-system") ? "Design system" : "Dashboard" };
}
export function MobileAdminNav({ navigation }: { navigation: AdminNavGroup[] }) {
  const pathname = usePathname();
  const current = adminLocation(pathname, navigation);
  const [open, setOpen] = useState<string[]>([current.group]);
  return <nav className={styles.mobileNav} aria-label="Admin">
    <Link href="/admin" aria-current={pathname === "/admin" ? "page" : undefined} className={`${styles.mobileLink} ${pathname === "/admin" ? styles.mobileLinkActive : ""}`}><AdminIcon name="admin-dashboard" className={styles.icon} /><span>Dashboard</span></Link>
    {mobileGroups(navigation).map((group) => {
      const expanded = open.includes(group.label);
      return <div key={group.label} className={styles.mobileGroup}>
        <button type="button" className={styles.mobileGroupToggle} aria-expanded={expanded} onClick={() => setOpen((previous) => expanded ? previous.filter((label) => label !== group.label) : [...previous, group.label])}><span>{group.label}</span><span>{group.items.length}</span><AdminIcon name={expanded ? "action-minus" : "action-plus"} /></button>
        {expanded && <div>{group.items.map((item) => { const active = current.label === item.label && current.group === group.label; return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`${styles.mobileLink} ${active ? styles.mobileLinkActive : ""}`}><AdminIcon name={item.icon} className={styles.icon} /><span>{item.label}</span></Link>; })}</div>}
      </div>;
    })}
  </nav>;
}
export function AdminNav({ collapsed = false, navigation }: { collapsed?: boolean; navigation: AdminNavGroup[] }) {
  const pathname = usePathname(); const effectivePath = NESTED_UNDER[pathname] ?? pathname;
  const isActive = (href: string) => href === "/admin" ? effectivePath === href : effectivePath.startsWith(href);
  return <nav className={`${styles.nav} ${collapsed ? styles.navCollapsed : ""}`} aria-label="Admin">{navigation.map((group) => <div className={styles.group} key={group.label || "dashboard"}>{group.label && <p className={styles.groupLabel}>{group.label}</p>}<div className={styles.groupItems}>{group.items.map((item) => <Link key={item.href} href={item.href} aria-label={item.label} title={collapsed ? item.label : undefined} aria-current={isActive(item.href) ? "page" : undefined} className={`${styles.navLink} ${isActive(item.href) ? styles.navLinkActive : ""}`}><AdminIcon name={item.icon} className={styles.icon} /><span className={styles.linkLabel}>{item.label}</span></Link>)}</div></div>)}</nav>;
}
