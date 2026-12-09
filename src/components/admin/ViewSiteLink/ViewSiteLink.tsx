"use client";

import { useSyncExternalStore } from "react";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import styles from "@/app/admin/(dashboard)/dashboard.module.css";

const subscribe = () => () => {};
const serverLocation = () => "/";
function publicLocation() {
    const saved = window.localStorage.getItem("conScept-last-public-location");
    // Older sessions may contain an admin URL. Never allow the admin shortcut
    // to point back into the protected area; fall back to the public home page
    // until a valid public location has been recorded.
    if (
      saved &&
      saved.startsWith("/") &&
      !saved.startsWith("/admin") &&
      !saved.startsWith("/api")
    ) {
      return saved.split("#", 1)[0] || "/";
    }
    return "/";
}

export function ViewSiteLink({ mobile = false, mobileDrawer = false }: { mobile?: boolean; mobileDrawer?: boolean }) {
  const href = useSyncExternalStore(subscribe, publicLocation, serverLocation);

  return (
    <a href={href} className={mobile ? styles.mobileViewSite : mobileDrawer ? styles.mobileDrawerViewSiteLink : styles.viewSiteLink} aria-label={mobile || mobileDrawer ? "View site (opens in a new tab)" : "View site"} title="View site" target={mobile || mobileDrawer ? "_blank" : undefined} rel={mobile || mobileDrawer ? "noopener noreferrer" : undefined}>
      <AdminIcon name="direction-external" />
      <span>View site</span>
    </a>
  );
}
