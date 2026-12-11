import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "./contract";

export function extensionRelatedReadingOptions(extensions: readonly PlatformExtension[], db: DatabaseSync, now: string) {
  return extensions.flatMap((extension) => extension.isEnabled() && extension.relatedReading ? [...extension.relatedReading.list(db, now)] : []);
}

export function findExtensionRelatedReading(extensions: readonly PlatformExtension[], db: DatabaseSync, slug: string, now: string) {
  for (const extension of extensions) {
    if (!extension.isEnabled() || !extension.relatedReading) continue;
    const item = extension.relatedReading.find(db, slug, now);
    if (item) return item;
  }
  return undefined;
}
