import type { DatabaseSync } from "node:sqlite";
import type { ExtensionInventory } from "../../platform/extensions/contract";

export function servicesExtensionInventory(db: DatabaseSync, enabled: boolean): ExtensionInventory {
  const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'service_items'").get();
  const columns = exists ? new Set((db.prepare("PRAGMA table_info(service_items)").all() as { name: string }[]).map((column) => column.name)) : new Set<string>();
  const items = columns.has("category_id") && columns.has("service_enabled") ? db.prepare("SELECT s.published, s.service_enabled FROM service_items s JOIN categories c ON c.id = s.category_id").all() as { published: number; service_enabled: number }[] : [];
  const dedicated = items.filter((item) => item.service_enabled).length;
  const published = items.filter((item) => item.service_enabled && item.published).length;
  const content = `${dedicated} dedicated services · ${published} published`;
  return {
    rows: [
      { label: "Public pages", value: enabled ? `/services and ${published} published service pages` : `Hidden · /services and ${published} published service pages` },
      { label: "Navigation", value: enabled ? "Available in the main navigation and footer" : "Hidden from the main navigation and footer" },
      { label: "Content", value: enabled ? content : `Kept · ${content}` },
      { label: "Admin", value: enabled ? "Content › Services" : "Categories remain available; service controls are hidden" },
    ],
    hidden: ["The Services page and published service pages, including links to them.", "Services navigation and related sections."],
    retained: [`${dedicated} dedicated services and their content remain saved. Categories remain available.`],
  };
}
