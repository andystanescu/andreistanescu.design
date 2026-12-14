import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "./contract";

/** Disabled or absent extensions do not load or query their admin editor. */
export async function getCategoryEditorContributionFor(db: DatabaseSync, categoryId: number, extensions: readonly PlatformExtension[]) {
  for (const extension of extensions) {
    if (!extension.isEnabled()) continue;
    const loader = extension.categories?.admin?.loadEditor;
    if (loader) return (await loader())(db, categoryId);
  }
}
