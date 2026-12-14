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

/** Owned pages have their own extension editor, even while the extension is absent. */
export function extensionPageOwned(db: DatabaseSync, slug: string): boolean {
  return Boolean(db.prepare("SELECT 1 FROM extension_page_owners WHERE slug = ?").get(slug));
}

/** Compact navigation only includes links to visible pages of enabled extensions. */
export function extensionCompactFooterLinks(db: DatabaseSync, extensions: readonly PlatformExtension[]) {
  const page = db.prepare("SELECT visible FROM pages WHERE slug = ?");
  return extensions.flatMap((extension) => {
    const link = extension.navigation?.compactFooterLink;
    if (!link || !extension.isEnabled() || !extensionPageAvailable(db, extensions, link.pageSlug)) return [];
    const record = page.get(link.pageSlug) as { visible: number } | undefined;
    return record?.visible === 1 ? [{ label: link.label, href: link.href }] : [];
  });
}

export function extensionFooterSections(db: DatabaseSync, extensions: readonly PlatformExtension[], settings: Record<string, string>) {
  const setting = db.prepare("SELECT value FROM settings WHERE key = ?");
  return extensions.flatMap((extension) => {
    const footer = extension.navigation?.footer;
    if (!extension.isEnabled() || !footer) return [];
    const saved = setting.get(footer.settingKey) as { value: string } | undefined;
    return (settings[footer.settingKey] ?? saved?.value ?? "1") === "1"
      ? [{ title: footer.title, indexLink: footer.indexLink, links: footer.links(db) }]
      : [];
  });
}

/** Enabled extensions provide the controls and links shown by the footer editor. */
export function extensionFooterControls(db: DatabaseSync, extensions: readonly PlatformExtension[]) {
  const setting = db.prepare("SELECT value FROM settings WHERE key = ?");
  return extensions.flatMap((extension) => {
    const footer = extension.navigation?.footer;
    if (!extension.isEnabled() || !footer) return [];
    const saved = setting.get(footer.settingKey) as { value: string } | undefined;
    return [{ settingKey: footer.settingKey, title: footer.title, visible: (saved?.value ?? "1") === "1", indexLink: footer.indexLink, links: footer.links(db) }];
  });
}

/** Only enabled, registered contributions can change their own footer settings. */
export function saveExtensionFooterControls(db: DatabaseSync, extensions: readonly PlatformExtension[], form: FormData) {
  const write = db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
  for (const extension of extensions) {
    const footer = extension.navigation?.footer;
    if (extension.isEnabled() && footer) write.run(footer.settingKey, form.has(footer.settingKey) ? "1" : "0");
  }
}
