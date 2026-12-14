import type { DatabaseSync } from "node:sqlite";
import type { ReactNode } from "react";
import type { PlatformExtension } from "./contract";

export type CategoryListRow = { id: number; name: string };
export type CategoryListContribution = {
  title: string;
  description: string;
  tabs?: ReactNode;
  rows: Record<number, { badge?: ReactNode; detail?: ReactNode; controls?: ReactNode; hasService?: boolean; editTitle?: string }>;
};
export type CategoryListProvider = (db: DatabaseSync, categories: readonly CategoryListRow[], insightsEnabled: boolean) => CategoryListContribution;

/** An unregistered or disabled extension must never run its data provider. */
export async function getCategoryListContribution(db: DatabaseSync, categories: readonly CategoryListRow[], insightsEnabled: boolean, extensions: readonly PlatformExtension[]): Promise<CategoryListContribution | undefined> {
  for (const extension of extensions) {
    if (!extension.isEnabled()) continue;
    const loader = extension.categories?.admin?.loadList;
    if (loader) return (await loader())(db, categories, insightsEnabled);
  }
}
