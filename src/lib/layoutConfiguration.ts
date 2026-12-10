import { db } from "@/lib/db";
import { layoutSections, type LayoutPage } from "./layoutDraft";
import { aboutLabels, homepageLabels } from "@/platform/extensions/homepageSections";
import { installedExtensions } from "@/platform/extensions/installed";

export function getLayoutConfiguration(page: LayoutPage) {
  const table = page === "homepage" ? "homepage_sections" : "about_sections";
  const rows = db.prepare(`SELECT key, visible, fixed FROM ${table} ORDER BY position ASC, key ASC`).all() as { key: string; visible: number; fixed: number }[];
  const labels = page === "homepage" ? homepageLabels(installedExtensions) : aboutLabels(installedExtensions);
  const sections = layoutSections(page, rows, labels).filter((section) => Object.hasOwn(labels, section.key));
  return { sections, revision: JSON.stringify(sections) };
}
