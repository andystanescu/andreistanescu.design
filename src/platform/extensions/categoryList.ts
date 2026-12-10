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
export function getCategoryListContribution(db: DatabaseSync, categories: readonly CategoryListRow[], insightsEnabled: boolean, extensions: readonly PlatformExtension[], providers: Readonly<Record<string, CategoryListProvider>>): CategoryListContribution | undefined {
  for (const extension of extensions) {
    const provider = providers[extension.id];
    if (provider && extension.isEnabled()) return provider(db, categories, insightsEnabled);
  }
}
