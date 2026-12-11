import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "../platform/extensions/contract";

/** Article contributions precede case-study values, preserving the existing casing preference. */
export function readExistingTags(db: DatabaseSync, extensions: readonly PlatformExtension[]): string[] {
  const contributed = extensions.flatMap((extension) => extension.isEnabled() ? [...(extension.existingTagValues?.(db) ?? [])] : []);
  const studies = (db.prepare("SELECT tags FROM case_studies").all() as Array<{ tags: string }>).map((row) => row.tags);
  const unique = new Map<string, string>();
  for (const tags of [...contributed, ...studies]) {
    for (const value of (tags || "").split(/[,;\n|*·]+/)) {
      const tag = value.trim();
      if (tag && !unique.has(tag.toLocaleLowerCase())) unique.set(tag.toLocaleLowerCase(), tag);
    }
  }
  return [...unique.values()].sort((a, b) => a.localeCompare(b));
}
