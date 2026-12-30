import type { DatabaseSync } from "node:sqlite";
import type { ComponentType, ReactNode } from "react";
import type { CategoryListProvider } from "./categoryList";

export type DesignSystemExample = { section: string; title: string; rule: string; code: string; preview: ReactNode };

export type HeroCollageItem = { kind: string; slug: string; title: string; image: string };
export type RelatedReadingContent = { slug: string; title: string; body: string; thumbnail_image: string };
export type HomepageEvidenceOption = { id: number; type: "article"; title: string; href: string };
export type ServiceEvidenceItem = { type: "article"; title: string; description: string; metadata: string; href: string };
export type OpportunityInventory = {
  contentType: string;
  table: string;
  accessColumns: readonly string[];
  pages: (db: DatabaseSync) => readonly {
    id: number; path: string; title: string; protected: boolean; scheduledAt?: string;
  }[];
};

export type DashboardContentLabel = { path: string; title: string; editHref?: string };
export type DashboardContentCheck = { label: string; detail: string; href: string; group: "Publishing" | "Essentials" | "Metadata" };
export type DashboardContentSummary = { stats: readonly { kind: "published" | "draft"; label: string; value: number; href: string }[]; checks: readonly DashboardContentCheck[] };
export type AdminNavigationItem = { label: string; href: string; icon: string; group: "Content"; replaceHref?: string };
export type ExtensionInventory = { rows: readonly { label: string; value: string }[]; hidden: readonly string[]; retained: readonly string[] };
export type CategoryEditorProvider = (db: DatabaseSync, categoryId: number) => { title: string; hasService: boolean; controls: ReactNode };
export type ExtensionEngagementRule = { readonly contentType: string; readonly engagedAttention: number; readonly engagedDepth: number; readonly engagedAlternateAttention: number; readonly engagedAlternateInteractions: number; readonly deepAttention: number; readonly deepDepth: number; readonly deepInteractions: number };
export type ExtensionReporting = { readonly contentType: string; readonly groupLabel: string; readonly singularLabel: string; readonly indexPath: string; readonly indexLabel: string; readonly actionDetail: string; readonly actionLabel: string; readonly metricLabel: string };
export type ExtensionAnalytics = { readonly pathPrefix: string; readonly indexType: "services_index"; readonly detailType: "service"; readonly action: { readonly attribute: string; readonly detail: string }; readonly engagement?: ExtensionEngagementRule; readonly reporting?: ExtensionReporting };

/** A registered extension is installed; enablement is a separate runtime decision. */
export type PlatformExtension = {
  readonly id: string;
  readonly designSystem?: { readonly sources: Readonly<Record<string, readonly string[]>>; readonly examples: (section: string) => Promise<DesignSystemExample[]> };
  readonly contractVersion: 1;
  readonly isEnabled: () => boolean;
  readonly analytics?: ExtensionAnalytics;
  readonly listing?: { readonly name: string; readonly description: string; readonly icon?: string; readonly manage?: { label: string; href: string }; readonly preview?: string; readonly inventory?: (db: DatabaseSync, enabled: boolean) => ExtensionInventory };
  readonly homepageSections?: readonly { readonly key: string; readonly label: string; readonly groupWith?: readonly string[]; readonly groupingNote?: string }[];
  /** Optional public section components, loaded only when their owner is enabled. */
  readonly publicSections?: readonly { readonly key: string; readonly load: () => Promise<ComponentType> }[];
  readonly aboutSections?: readonly { readonly key: string; readonly label: string; readonly publicSection?: string }[];
  readonly heroCollageItems?: (db: DatabaseSync, now: string) => readonly HeroCollageItem[];
  readonly relatedReading?: { readonly contentType: "article"; readonly list: (db: DatabaseSync, now: string) => readonly RelatedReadingContent[]; readonly find: (db: DatabaseSync, slug: string, now: string) => RelatedReadingContent | undefined };
  readonly homepageEvidence?: (db: DatabaseSync, now: string) => readonly HomepageEvidenceOption[];
  /** Published article evidence that matches the supplied category names and aliases. */
  readonly serviceEvidence?: (db: DatabaseSync, categoryNames: readonly string[], now: string) => readonly ServiceEvidenceItem[];
  readonly existingTagValues?: (db: DatabaseSync) => readonly string[];
  readonly opportunityInventory?: OpportunityInventory;
  readonly dashboardContentLabels?: (db: DatabaseSync) => readonly DashboardContentLabel[];
  readonly dashboardContentSummary?: (db: DatabaseSync, now: string) => DashboardContentSummary;
  readonly adminNavigation?: readonly AdminNavigationItem[];
  /** Admin and admin API route prefixes restricted to this extension. */
  readonly adminRoutePrefixes?: readonly string[];
  /** Local route prefixes and homepage anchors owned by this extension. */
  readonly homepageDestinations?: { readonly routePrefixes?: readonly string[]; readonly anchors?: readonly string[] };
  /** Validate extension-owned public paths before streaming begins. */
  readonly publicRouteExists?: (db: DatabaseSync, pathname: string, context?: { authenticatedPreview: boolean }) => boolean | undefined;
  /** Relative public URLs that are eligible for the sitemap at the given UK time. */
  readonly sitemapPaths?: (db: DatabaseSync, now: string) => readonly string[];
  readonly transfer?: {
    readonly key: string;
    readonly label: string;
    readonly description: string;
    readonly images: boolean;
    readonly unavailableMessage: string;
    readonly importUnavailableMessage: string;
    /** Version 1 articles are stored at the root; other contributions default to configuration. */
    readonly location?: "root" | "configuration";
    /** Optional version-1 response key for missing media found in this content type. */
    readonly missingMediaResultKey?: string;
    readonly afterCategoriesImport?: (db: DatabaseSync) => void;
    readonly evidence?: { readonly type: string; readonly slugForId: (db: DatabaseSync, id: number) => string | undefined; readonly idForSlug: (db: DatabaseSync, slug: string) => number | undefined };
    readonly exportRecords: (db: DatabaseSync) => readonly Record<string, unknown>[];
    /** Runs within Core's content-import transaction after categories are imported. */
    readonly importRecords: (db: DatabaseSync, records: readonly Record<string, unknown>[]) => void;
  };
  readonly navigation?: {
    /** Page records remain in Core so their order and visibility survive removal. */
    readonly pageSlugs?: readonly string[];
    /** Optional compact-footer navigation link for a visible owned page. */
    readonly compactFooterLink?: { readonly pageSlug: string; readonly label: string; readonly href: string };
    readonly footer?: {
      readonly settingKey: string;
      readonly title: string;
      readonly indexLink: { readonly label: string; readonly href: string };
      readonly links: (db: DatabaseSync) => readonly { label: string; href: string }[];
    };
  };
  /** Category callbacks run inside the caller's transaction. */
  readonly categories?: {
    /** Admin contributions are loaded only for enabled extensions. */
    readonly admin?: { readonly loadEditor?: () => Promise<CategoryEditorProvider>; readonly loadList?: () => Promise<CategoryListProvider> };
    /** Optional full editor submission, provided by the owning extension. */
    readonly editRequest?: (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;
    /** Optional category-level dedicated-page toggle, provided by its extension. */
    readonly toggleDedicatedPageRequest?: (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>;
    readonly updated?: (db: DatabaseSync, category: { id: number; name: string; description: string; previousName?: string }) => void;
    readonly reordered?: (db: DatabaseSync, categoryIds: readonly number[]) => void;
    /** Disabled extensions may protect stored data from deletion. */
    readonly beforeDelete?: (db: DatabaseSync, categoryId: number, enabled: boolean) => string | undefined;
    readonly retainedDataGuard?: { readonly dataTable: string; readonly relationTable: string; readonly categoryColumn: string; readonly migrationSetting?: string; readonly message: string };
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
  const publicSectionKeys = new Set<string>();
  for (const extension of extensions) {
    if (typeof extension.id !== "string" || !/^[a-z][a-z0-9-]*$/.test(extension.id)) throw new Error(`Invalid extension ID: ${extension.id}`);
    if (extension.contractVersion !== 1) throw new Error(`Unsupported extension contract for ${extension.id}`);
    if (typeof extension.isEnabled !== "function") throw new Error(`Missing enablement check for ${extension.id}`);
    if (extension.analytics && (!/^\/[a-z0-9-]+$/.test(extension.analytics.pathPrefix) || extension.analytics.indexType !== "services_index" || extension.analytics.detailType !== "service" || !/^data-[a-z0-9-]+$/.test(extension.analytics.action?.attribute ?? "") || !/^[a-z_]+$/.test(extension.analytics.action?.detail ?? ""))) throw new Error(`Invalid analytics contribution for ${extension.id}`);
    if (extension.listing && (typeof extension.listing.name !== "string" || !extension.listing.name.trim() || typeof extension.listing.description !== "string")) throw new Error(`Invalid extension listing for ${extension.id}`);
    if (extension.heroCollageItems !== undefined && typeof extension.heroCollageItems !== "function") throw new Error(`Invalid hero collage contribution for ${extension.id}`);
    if (extension.relatedReading && (extension.relatedReading.contentType !== "article" || typeof extension.relatedReading.list !== "function" || typeof extension.relatedReading.find !== "function")) throw new Error(`Invalid related reading contribution for ${extension.id}`);
    if (extension.homepageEvidence !== undefined && typeof extension.homepageEvidence !== "function") throw new Error(`Invalid homepage evidence contribution for ${extension.id}`);
    if (extension.serviceEvidence !== undefined && typeof extension.serviceEvidence !== "function") throw new Error(`Invalid service evidence contribution for ${extension.id}`);
    if (extension.existingTagValues !== undefined && typeof extension.existingTagValues !== "function") throw new Error(`Invalid tag contribution for ${extension.id}`);
    if (extension.dashboardContentLabels !== undefined && typeof extension.dashboardContentLabels !== "function") throw new Error(`Invalid dashboard content contribution for ${extension.id}`);
    if (extension.dashboardContentSummary !== undefined && typeof extension.dashboardContentSummary !== "function") throw new Error(`Invalid dashboard summary contribution for ${extension.id}`);
    if (extension.sitemapPaths !== undefined && typeof extension.sitemapPaths !== "function") throw new Error(`Invalid sitemap contribution for ${extension.id}`);
    if (extension.publicRouteExists !== undefined && typeof extension.publicRouteExists !== "function") throw new Error(`Invalid public route contribution for ${extension.id}`);
    if (extension.adminRoutePrefixes && (!Array.isArray(extension.adminRoutePrefixes) || extension.adminRoutePrefixes.some((prefix) => typeof prefix !== "string" || !/^\/(?:api\/)?admin\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(prefix) || ["/admin/login", "/api/admin/login", "/api/admin/setup", "/api/admin/recover", "/api/admin/recovery-request", "/api/admin/reset"].some((reserved) => reserved === prefix || reserved.startsWith(`${prefix}/`) || prefix.startsWith(`${reserved}/`))))) throw new Error(`Invalid admin route contribution for ${extension.id}`);
    if (extension.homepageDestinations && ((extension.homepageDestinations.routePrefixes && (!Array.isArray(extension.homepageDestinations.routePrefixes) || extension.homepageDestinations.routePrefixes.some((path) => typeof path !== "string" || !/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(path)))) || (extension.homepageDestinations.anchors && (!Array.isArray(extension.homepageDestinations.anchors) || extension.homepageDestinations.anchors.some((anchor) => typeof anchor !== "string" || !/^[a-z][a-z0-9_-]*$/i.test(anchor)))))) throw new Error(`Invalid homepage destinations for ${extension.id}`);
    if (extension.adminNavigation && (!Array.isArray(extension.adminNavigation) || extension.adminNavigation.some((item) => !item || item.group !== "Content" || typeof item.label !== "string" || !item.label.trim() || typeof item.href !== "string" || !item.href.startsWith("/admin/") || typeof item.icon !== "string" || !/^[a-z0-9-]+$/.test(item.icon) || (item.replaceHref !== undefined && (typeof item.replaceHref !== "string" || !item.replaceHref.startsWith("/admin/")))))) throw new Error(`Invalid admin navigation contribution for ${extension.id}`);
    if (extension.homepageSections && (!Array.isArray(extension.homepageSections) || extension.homepageSections.some((section) =>
      !section || typeof section.key !== "string" || !/^[a-z][a-z0-9_]*$/.test(section.key) ||
      typeof section.label !== "string" || !section.label.trim() ||
      (section.groupWith !== undefined && (!Array.isArray(section.groupWith) || section.groupWith.some((key: unknown) => typeof key !== "string")))
    ))) throw new Error(`Invalid homepage contribution for ${extension.id}`);
    if (extension.publicSections) {
      if (!Array.isArray(extension.publicSections)) throw new Error(`Invalid public sections for ${extension.id}`);
      for (const section of extension.publicSections) {
        if (!section || typeof section.key !== "string" || !/^[a-z][a-z0-9_]*$/.test(section.key) || typeof section.load !== "function" || publicSectionKeys.has(section.key)) throw new Error(`Invalid public section for ${extension.id}`);
        publicSectionKeys.add(section.key);
      }
    }
    if (extension.aboutSections && (!Array.isArray(extension.aboutSections) || extension.aboutSections.some((section) => !section || typeof section.key !== "string" || !/^[a-z][a-z0-9_]*$/.test(section.key) || typeof section.label !== "string" || !section.label.trim() || (section.publicSection !== undefined && (typeof section.publicSection !== "string" || !/^[a-z][a-z0-9_]*$/.test(section.publicSection) || !extension.publicSections?.some((item) => item.key === section.publicSection)))))) throw new Error(`Invalid About contribution for ${extension.id}`);
    if (extension.transfer && (!/^[a-z][a-zA-Z0-9]*$/.test(extension.transfer.key) || typeof extension.transfer.exportRecords !== "function" || typeof extension.transfer.importRecords !== "function")) throw new Error(`Invalid transfer contribution for ${extension.id}`);
    if (extension.transfer && ((extension.transfer.location !== undefined && !["root", "configuration"].includes(extension.transfer.location)) || (extension.transfer.afterCategoriesImport !== undefined && typeof extension.transfer.afterCategoriesImport !== "function") || (extension.transfer.missingMediaResultKey !== undefined && !/^[a-z][a-zA-Z0-9]*$/.test(extension.transfer.missingMediaResultKey)) || (extension.transfer.evidence && (typeof extension.transfer.evidence.type !== "string" || !extension.transfer.evidence.type || typeof extension.transfer.evidence.slugForId !== "function" || typeof extension.transfer.evidence.idForSlug !== "function")))) throw new Error(`Invalid transfer contribution for ${extension.id}`);
    if (extension.navigation?.pageSlugs !== undefined && (!Array.isArray(extension.navigation.pageSlugs) || extension.navigation.pageSlugs.some((slug) => typeof slug !== "string" || !/^[a-z0-9-]+$/.test(slug)))) throw new Error(`Invalid navigation pages for ${extension.id}`);
    if (extension.navigation?.compactFooterLink) {
      const link = extension.navigation.compactFooterLink;
      if (!(extension.navigation.pageSlugs ?? []).includes(link.pageSlug) || typeof link.label !== "string" || !link.label.trim() || link.href !== `/${link.pageSlug}`) throw new Error(`Invalid compact footer contribution for ${extension.id}`);
    }
    if (extension.navigation?.footer) {
      const footer = extension.navigation.footer;
      if (!/^footer_show_[a-z][a-z0-9_]*$/.test(footer.settingKey) || ["footer_show_navigation", "footer_show_contact"].includes(footer.settingKey) || footerKeys.has(footer.settingKey) || typeof footer.title !== "string" || !footer.title.trim() || typeof footer.indexLink?.label !== "string" || typeof footer.indexLink?.href !== "string" || !footer.indexLink.href.startsWith("/") || typeof footer.links !== "function") throw new Error(`Invalid footer contribution for ${extension.id}`);
      footerKeys.add(footer.settingKey);
    }
    for (const stage of ["preSchema", "schema", "afterCoreSchema", "beforeCategories", "afterStarterContent", "afterCategories"] as const) {
      const hook = extension.migrations?.[stage];
      if (hook !== undefined && typeof hook !== "function") throw new Error(`Invalid ${stage} migration for ${extension.id}`);
    }
    for (const hook of ["updated", "reordered", "beforeDelete", "editRequest", "toggleDedicatedPageRequest"] as const) {
      const callback = extension.categories?.[hook];
      if (callback !== undefined && typeof callback !== "function") throw new Error(`Invalid category ${hook} callback for ${extension.id}`);
    }
    if (extension.categories?.admin && [extension.categories.admin.loadEditor, extension.categories.admin.loadList].some((loader) => loader !== undefined && typeof loader !== "function")) throw new Error(`Invalid category admin contribution for ${extension.id}`);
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


export function notifyCategoryUpdated(extensions: readonly PlatformExtension[], db: DatabaseSync, category: { id: number; name: string; description: string; previousName?: string }): void {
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
