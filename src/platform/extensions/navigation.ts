import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "./contract";

/** Persist claims, including disabled extensions, without transferring ownership. */
export function registerExtensionPages(db: DatabaseSync, extensions: readonly PlatformExtension[]) {
  const owner = db.prepare("SELECT extension_id FROM extension_page_owners WHERE slug = ?");
  const insert = db.prepare("INSERT OR IGNORE INTO extension_page_owners (slug, extension_id) VALUES (?, ?)");
  for (const extension of extensions) for (const slug of extension.navigation?.pageSlugs ?? []) {
    const existing = owner.get(slug) as { extension_id: string } | undefined;
    if (existing && existing.extension_id !== extension.id) throw new Error(`Page ${slug} is already owned by ${existing.extension_id}`);
    insert.run(slug, extension.id);
  }
}

export function extensionPageAvailable(db: DatabaseSync, extensions: readonly PlatformExtension[], slug: string): boolean {
  const owner = db.prepare("SELECT extension_id FROM extension_page_owners WHERE slug = ?").get(slug) as { extension_id: string } | undefined;
  return !owner || extensions.some((extension) => extension.id === owner.extension_id && extension.isEnabled());
}

export function extensionFooterSections(db: DatabaseSync, extensions: readonly PlatformExtension[], settings: Record<string, string>) {
  return extensions.flatMap((extension) => {
    const footer = extension.navigation?.footer;
    return extension.isEnabled() && footer && settings[footer.settingKey] === "1"
      ? [{ title: footer.title, indexLink: footer.indexLink, links: footer.links(db) }]
      : [];
  });
}
