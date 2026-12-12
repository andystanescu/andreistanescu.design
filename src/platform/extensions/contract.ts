import type { DatabaseSync } from "node:sqlite";

export type HeroCollageItem = { kind: string; slug: string; title: string; image: string };
export type RelatedReadingContent = { slug: string; title: string; body: string; thumbnail_image: string };
export type HomepageEvidenceOption = { id: number; type: "article"; title: string; href: string };
export type DashboardContentLabel = { path: string; title: string; editHref?: string };
export type DashboardContentCheck = { label: string; detail: string; href: string; group: "Publishing" | "Essentials" | "Metadata" };
export type DashboardContentSummary = { stats: readonly { kind: "published" | "draft"; label: string; value: number; href: string }[]; checks: readonly DashboardContentCheck[] };
export type AdminNavigationItem = { label: string; href: string; icon: string; group: "Content"; replaceHref?: string };
export type ExtensionInventory = { rows: readonly { label: string; value: string }[]; hidden: readonly string[]; retained: readonly string[] };

/** A registered extension is installed; enablement is a separate runtime decision. */
export type PlatformExtension = {
  readonly id: string;
  readonly contractVersion: 1;
  readonly isEnabled: () => boolean;
  readonly listing?: { readonly name: string; readonly description: string; readonly icon?: string; readonly manage?: { label: string; href: string }; readonly preview?: string; readonly inventory?: (db: DatabaseSync, enabled: boolean) => ExtensionInventory };
  readonly homepageSections?: readonly { readonly key: string; readonly label: string; readonly groupWith?: readonly string[]; readonly groupingNote?: string }[];
  readonly aboutSections?: readonly { readonly key: string; readonly label: string }[];
  readonly heroCollageItems?: (db: DatabaseSync, now: string) => readonly HeroCollageItem[];
  readonly relatedReading?: { readonly contentType: "article"; readonly list: (db: DatabaseSync, now: string) => readonly RelatedReadingContent[]; readonly find: (db: DatabaseSync, slug: string, now: string) => RelatedReadingContent | undefined };
  readonly homepageEvidence?: (db: DatabaseSync, now: string) => readonly HomepageEvidenceOption[];
  readonly existingTagValues?: (db: DatabaseSync) => readonly string[];
  readonly dashboardContentLabels?: (db: DatabaseSync) => readonly DashboardContentLabel[];
  readonly dashboardContentSummary?: (db: DatabaseSync, now: string) => DashboardContentSummary;
  readonly adminNavigation?: readonly AdminNavigationItem[];
  readonly transfer?: {
    readonly key: string;
    readonly label: string;
    readonly description: string;
    readonly images: boolean;
    readonly unavailableMessage: string;
    readonly importUnavailableMessage: string;
    readonly exportRecords: (db: DatabaseSync) => readonly Record<string, unknown>[];
    /** Runs within Core's content-import transaction after categories are imported. */
    readonly importRecords: (db: DatabaseSync, records: readonly Record<string, unknown>[]) => void;
  };
  readonly navigation?: {
    /** Page records remain in Core so their order and visibility survive removal. */
    readonly pageSlugs?: readonly string[];
    readonly footer?: {
      readonly settingKey: string;
      readonly title: string;
      readonly indexLink: { readonly label: string; readonly href: string };
      readonly links: (db: DatabaseSync) => readonly { label: string; href: string }[];
    };
  };
  /** Category callbacks run inside the caller's transaction. */
  readonly categories?: {
    /** Optional full editor submission, provided by the owning extension. */
    readonly editRequest?: (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;
    readonly updated?: (db: DatabaseSync, category: { id: number; name: string; description: string }) => void;
    readonly reordered?: (db: DatabaseSync, categoryIds: readonly number[]) => void;
    /** Disabled extensions may protect stored data from deletion. */
    readonly beforeDelete?: (db: DatabaseSync, categoryId: number, enabled: boolean) => string | undefined;
  };
  readonly migrations?: {
    /** Runs before other extension schema migrations. */
    readonly preSchema?: (db: DatabaseSync) => void;
    /** Runs after the initial Core tables exist, before legacy data backfills. */
    readonly schema?: (db: DatabaseSync) => void;
    /** Runs at the legacy Core schema upgrade boundary. */
    readonly afterCoreSchema?: (db: DatabaseSync) => void;
    /** Seeds extension data before Core category migration. */
    readonly beforeCategories?: (db: DatabaseSync) => void;
    /** Runs after Core starter content and before the category foundation. */
    readonly afterStarterContent?: (db: DatabaseSync) => void;
    /** Runs after the Core category foundation and before initialization commits. */
    readonly afterCategories?: (db: DatabaseSync) => void;
  };
};

export type ExtensionMigrationStage = "preSchema" | "schema" | "afterCoreSchema" | "beforeCategories" | "afterStarterContent" | "afterCategories";

/** Preserve registration order; fail early rather than running a module twice. */
export function createExtensionRegistry(extensions: readonly PlatformExtension[]): readonly PlatformExtension[] {
  const ids = new Set<string>();
  const footerKeys = new Set<string>();
  for (const extension of extensions) {
    if (typeof extension.id !== "string" || !/^[a-z][a-z0-9-]*$/.test(extension.id)) throw new Error(`Invalid extension ID: ${extension.id}`);
    if (extension.contractVersion !== 1) throw new Error(`Unsupported extension contract for ${extension.id}`);
    if (typeof extension.isEnabled !== "function") throw new Error(`Missing enablement check for ${extension.id}`);
    if (extension.listing && (typeof extension.listing.name !== "string" || !extension.listing.name.trim() || typeof extension.listing.description !== "string")) throw new Error(`Invalid extension listing for ${extension.id}`);
    if (extension.heroCollageItems !== undefined && typeof extension.heroCollageItems !== "function") throw new Error(`Invalid hero collage contribution for ${extension.id}`);
    if (extension.relatedReading && (extension.relatedReading.contentType !== "article" || typeof extension.relatedReading.list !== "function" || typeof extension.relatedReading.find !== "function")) throw new Error(`Invalid related reading contribution for ${extension.id}`);
    if (extension.homepageEvidence !== undefined && typeof extension.homepageEvidence !== "function") throw new Error(`Invalid homepage evidence contribution for ${extension.id}`);
    if (extension.existingTagValues !== undefined && typeof extension.existingTagValues !== "function") throw new Error(`Invalid tag contribution for ${extension.id}`);
    if (extension.dashboardContentLabels !== undefined && typeof extension.dashboardContentLabels !== "function") throw new Error(`Invalid dashboard content contribution for ${extension.id}`);
    if (extension.dashboardContentSummary !== undefined && typeof extension.dashboardContentSummary !== "function") throw new Error(`Invalid dashboard summary contribution for ${extension.id}`);
    if (extension.adminNavigation && (!Array.isArray(extension.adminNavigation) || extension.adminNavigation.some((item) => !item || item.group !== "Content" || typeof item.label !== "string" || !item.label.trim() || typeof item.href !== "string" || !item.href.startsWith("/admin/") || typeof item.icon !== "string" || !/^[a-z0-9-]+$/.test(item.icon) || (item.replaceHref !== undefined && (typeof item.replaceHref !== "string" || !item.replaceHref.startsWith("/admin/")))))) throw new Error(`Invalid admin navigation contribution for ${extension.id}`);
    if (extension.homepageSections && (!Array.isArray(extension.homepageSections) || extension.homepageSections.some((section) =>
      !section || typeof section.key !== "string" || !/^[a-z][a-z0-9_]*$/.test(section.key) ||
      typeof section.label !== "string" || !section.label.trim() ||
      (section.groupWith !== undefined && (!Array.isArray(section.groupWith) || section.groupWith.some((key: unknown) => typeof key !== "string")))
    ))) throw new Error(`Invalid homepage contribution for ${extension.id}`);
    if (extension.aboutSections && (!Array.isArray(extension.aboutSections) || extension.aboutSections.some((section) => !section || typeof section.key !== "string" || !/^[a-z][a-z0-9_]*$/.test(section.key) || typeof section.label !== "string" || !section.label.trim()))) throw new Error(`Invalid About contribution for ${extension.id}`);
    if (extension.transfer && (!/^[a-z][a-zA-Z0-9]*$/.test(extension.transfer.key) || typeof extension.transfer.exportRecords !== "function" || typeof extension.transfer.importRecords !== "function")) throw new Error(`Invalid transfer contribution for ${extension.id}`);
    if (extension.navigation?.pageSlugs !== undefined && (!Array.isArray(extension.navigation.pageSlugs) || extension.navigation.pageSlugs.some((slug) => typeof slug !== "string" || !/^[a-z0-9-]+$/.test(slug)))) throw new Error(`Invalid navigation pages for ${extension.id}`);
    if (extension.navigation?.footer) {
      const footer = extension.navigation.footer;
      if (!/^footer_show_[a-z][a-z0-9_]*$/.test(footer.settingKey) || ["footer_show_navigation", "footer_show_contact"].includes(footer.settingKey) || footerKeys.has(footer.settingKey) || typeof footer.title !== "string" || !footer.title.trim() || typeof footer.indexLink?.label !== "string" || typeof footer.indexLink?.href !== "string" || !footer.indexLink.href.startsWith("/") || typeof footer.links !== "function") throw new Error(`Invalid footer contribution for ${extension.id}`);
      footerKeys.add(footer.settingKey);
    }
    for (const stage of ["preSchema", "schema", "afterCoreSchema", "beforeCategories", "afterStarterContent", "afterCategories"] as const) {
      const hook = extension.migrations?.[stage];
      if (hook !== undefined && typeof hook !== "function") throw new Error(`Invalid ${stage} migration for ${extension.id}`);
    }
    for (const hook of ["updated", "reordered", "beforeDelete", "editRequest"] as const) {
      const callback = extension.categories?.[hook];
      if (callback !== undefined && typeof callback !== "function") throw new Error(`Invalid category ${hook} callback for ${extension.id}`);
    }
    if (ids.has(extension.id)) throw new Error(`Duplicate extension ID: ${extension.id}`);
    ids.add(extension.id);
  }
  return Object.freeze([...extensions]);
}

/** Capture enablement once per initialization so all stages see the same modules. */
export function enabledExtensions(extensions: readonly PlatformExtension[]): readonly PlatformExtension[] {
  return extensions.filter((extension) => extension.isEnabled());
}

/** The caller owns the transaction, including commit and rollback. */
export function runExtensionMigrations(extensions: readonly PlatformExtension[], stage: ExtensionMigrationStage, db: DatabaseSync): void {
  for (const extension of extensions) extension.migrations?.[stage]?.(db);
}


export function notifyCategoryUpdated(extensions: readonly PlatformExtension[], db: DatabaseSync, category: { id: number; name: string; description: string }): void {
  for (const extension of extensions) if (extension.isEnabled()) extension.categories?.updated?.(db, category);
}

export function notifyCategoriesReordered(extensions: readonly PlatformExtension[], db: DatabaseSync, categoryIds: readonly number[]): void {
  for (const extension of extensions) if (extension.isEnabled()) extension.categories?.reordered?.(db, categoryIds);
}

/** Return an actionable reason to stop; the caller rolls back the transaction. */
export function prepareCategoryDeletion(extensions: readonly PlatformExtension[], db: DatabaseSync, categoryId: number): string | undefined {
  for (const extension of extensions) {
    const reason = extension.categories?.beforeDelete?.(db, categoryId, extension.isEnabled());
    if (reason) return reason;
  }
}
