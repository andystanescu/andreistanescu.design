import { caseInventory, createContentAvailability, observeAvailability } from "./migrations/0014-content-availability";
import { addEnquiryQuality } from "./migrations/0015-enquiry-quality";
import { addEnquiryAttribution } from "./migrations/0016-enquiry-attribution";
import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "@/platform/extensions/contract";
import { enabledExtensions, runExtensionMigrations } from "@/platform/extensions/contract";
import { migrateCategoryFoundation } from "@/lib/categoryMigration";
import { createCoreSchema } from "./migrations/0001-create-core";
import { upgradeLegacyCore } from "./migrations/0002-upgrade-legacy";
import { upgradeCoreContent } from "./migrations/0003-upgrade-content";
import { createContentImportRecovery } from "./migrations/0004-content-import-recovery";
import { createExtensionPageOwnership } from "./migrations/0005-extension-page-ownership";
import { createExtensionDestinationOwnership } from "./migrations/0006-extension-destination-ownership";
import { createExtensionAdminRouteOwnership } from "./migrations/0007-extension-admin-route-ownership";
import { createExtensionCategoryGuards } from "./migrations/0008-extension-category-guards";
import { preserveLegacyServicesCategoryGuard } from "./migrations/0009-legacy-services-category-guard";
import { createExtensionEngagementRules } from "./migrations/0010-extension-engagement-rules";
import { registerEngagementRules } from "@/platform/extensions/engagementRules";
import { createExtensionReporting } from "./migrations/0011-extension-reporting";
import { preserveLegacyInsightsOwnership } from "./migrations/0012-legacy-insights-ownership";
import { createGithubConnection } from "./migrations/0013-github-connection";
import { registerReporting } from "@/platform/extensions/reporting";
import { registerCategoryGuards } from "@/platform/extensions/categoryGuards";
import { registerExtensionAdminRoutes } from "@/platform/extensions/adminRoutes";
import { registerHomepageDestinations } from "@/platform/extensions/homepageDestinations";
import { registerExtensionPages } from "@/platform/extensions/navigation";
import { ensureMigrationTable, runCoreMigration } from "./migrationRunner";
import { seedBeforeExtensions, seedAfterExtensions } from "./starterContent";

/** The initialization transaction preserves the established extension ordering. */
export function initializeDatabase(db: DatabaseSync, extensions: readonly PlatformExtension[], beforeExtensions?: () => void) {
  db.exec("BEGIN IMMEDIATE;");
  try {
    beforeExtensions?.();
    const enabledModules = enabledExtensions(extensions);
    ensureMigrationTable(db);
    runCoreMigration(db, 1, "create-core-schema", createCoreSchema);
    runExtensionMigrations(enabledModules, "preSchema", db);
    runExtensionMigrations(enabledModules, "schema", db);
    runCoreMigration(db, 2, "upgrade-legacy-core", upgradeLegacyCore);
    runExtensionMigrations(enabledModules, "afterCoreSchema", db);
    runCoreMigration(db, 3, "upgrade-core-content", upgradeCoreContent);
    runCoreMigration(db, 4, "content-import-recovery", createContentImportRecovery);
    runCoreMigration(db, 5, "extension-page-ownership", createExtensionPageOwnership);
    runCoreMigration(db, 6, "extension-destination-ownership", createExtensionDestinationOwnership);
    runCoreMigration(db, 7, "extension-admin-route-ownership", createExtensionAdminRouteOwnership);
    runCoreMigration(db, 8, "extension-category-guards", createExtensionCategoryGuards);
    runCoreMigration(db, 9, "legacy-services-category-guard", preserveLegacyServicesCategoryGuard);
    runCoreMigration(db, 10, "extension-engagement-rules", createExtensionEngagementRules);
    runCoreMigration(db, 11, "extension-reporting", createExtensionReporting);
    runCoreMigration(db, 12, "legacy-insights-ownership", preserveLegacyInsightsOwnership);
    runCoreMigration(db, 13, "github-connection", createGithubConnection);
    runCoreMigration(db, 14, "content-availability", createContentAvailability);
    runCoreMigration(db, 15, "enquiry-quality", addEnquiryQuality);
    runCoreMigration(db, 16, "enquiry-attribution", addEnquiryAttribution);
    registerExtensionPages(db, extensions);
    registerHomepageDestinations(db, extensions);
    registerExtensionAdminRoutes(db, extensions);
    registerCategoryGuards(db, extensions);
    registerEngagementRules(db, extensions);
    registerReporting(db, extensions);
    seedBeforeExtensions(db);
    runExtensionMigrations(enabledModules, "beforeCategories", db);
    seedAfterExtensions(db);
    runExtensionMigrations(enabledModules, "afterStarterContent", db);
    migrateCategoryFoundation(db);
    runExtensionMigrations(enabledModules, "afterCategories", db);
    observeAvailability(db, caseInventory);
    for (const extension of enabledModules) {
      if (extension.opportunityInventory) observeAvailability(db, extension.opportunityInventory);
    }
    db.exec("COMMIT;");
  } catch (error) {
    try {
      if (db.isTransaction) db.exec("ROLLBACK;");
    } catch {
      // Preserve the original initialization failure.
    }
    throw error;
  }
}
