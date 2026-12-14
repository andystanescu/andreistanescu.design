import type { PlatformExtension } from "./contract";
import type { DatabaseSync } from "node:sqlite";

export function extensionPublicRouteExists(db: DatabaseSync, extensions: readonly PlatformExtension[], pathname: string, context?: { authenticatedPreview: boolean }): boolean {
  return !extensions.some((extension) => extension.isEnabled() && extension.publicRouteExists?.(db, pathname, context) === false);
}

export function findPublicSection(extensions: readonly PlatformExtension[], key: string) {
  for (const extension of extensions) {
    if (!extension.isEnabled()) continue;
    const section = extension.publicSections?.find((item) => item.key === key);
    if (section) return section;
  }
}

/** Map saved section keys to the owning extension's rendering contribution. */
export function publicPageSectionKeys(extensions: readonly PlatformExtension[], page: "homepage" | "about") {
  const result: Record<string, string> = {};
  for (const extension of extensions) {
    if (!extension.isEnabled()) continue;
    const sections = page === "homepage" ? extension.homepageSections : extension.aboutSections;
    for (const section of sections ?? []) {
      const componentKey = "publicSection" in section ? section.publicSection ?? section.key : section.key;
      if (extension.publicSections?.some((item) => item.key === componentKey)) result[section.key] = componentKey;
    }
  }
  return result;
}
