import type { DatabaseSync } from "node:sqlite";
import { renameInsightCategory, unlinkInsightsCategory } from "./migration";

export function updateInsightCategory(db: DatabaseSync, category: { name: string; previousName?: string }) {
  if (category.previousName) renameInsightCategory(db, category.previousName, category.name);
}

export function prepareInsightCategoryDeletion(db: DatabaseSync, categoryId: number, enabled: boolean): string | undefined {
  if (enabled) unlinkInsightsCategory(db, categoryId);
  return undefined;
}

export const insightsCategoryGuard = {
  dataTable: "insights", relationTable: "insight_categories", categoryColumn: "category_id", migrationSetting: "insights_categories_v1",
  message: "Stored article content may reference this category. Enable Insights to review before deleting.",
};
