import type { ReactNode } from "react";
import type { DatabaseSync } from "node:sqlite";
import { installedExtensions } from "./installed";
import { servicesCategoryEditor } from "@/modules/services/adminCategoryEditor";
import { servicesCategoryList } from "@/modules/services/adminCategoryList";
import { getCategoryListContribution, type CategoryListRow } from "./categoryList";

type CategoryEditorContribution = { title: string; hasService: boolean; controls: ReactNode };

// Application composition: a Core-only distribution can register no admin contributors.
const categoryEditors: Record<string, (db: DatabaseSync, categoryId: number) => CategoryEditorContribution> = {
  services: servicesCategoryEditor,
};

export function getCategoryEditorContribution(db: DatabaseSync, categoryId: number): CategoryEditorContribution | undefined {
  for (const extension of installedExtensions) {
    const contributor = categoryEditors[extension.id];
    if (contributor && extension.isEnabled()) return contributor(db, categoryId);
  }
}

export function getInstalledCategoryListContribution(db: DatabaseSync, categories: readonly CategoryListRow[], insightsEnabled: boolean) {
  return getCategoryListContribution(db, categories, insightsEnabled, installedExtensions, { services: servicesCategoryList });
}
