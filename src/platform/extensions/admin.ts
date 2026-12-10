import type { ReactNode } from "react";
import type { DatabaseSync } from "node:sqlite";
import { installedExtensions } from "./installed";
import { servicesCategoryEditor } from "@/modules/services/adminCategoryEditor";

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
