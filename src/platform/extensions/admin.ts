import type { DatabaseSync } from "node:sqlite";
import { installedExtensions } from "./installed";
import { getCategoryListContribution, type CategoryListRow } from "./categoryList";
import { getCategoryEditorContributionFor } from "./categoryEditor";

export function getCategoryEditorContribution(db: DatabaseSync, categoryId: number) {
  return getCategoryEditorContributionFor(db, categoryId, installedExtensions);
}

export function getInstalledCategoryListContribution(db: DatabaseSync, categories: readonly CategoryListRow[], insightsEnabled: boolean) {
  return getCategoryListContribution(db, categories, insightsEnabled, installedExtensions);
}
