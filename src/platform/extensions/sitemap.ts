import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "./contract";

/** Only enabled extensions can contribute public paths. */
export function extensionSitemapPaths(db: DatabaseSync, extensions: readonly PlatformExtension[], now: string): string[] {
  return extensions.flatMap((extension) => extension.isEnabled() ? [...(extension.sitemapPaths?.(db, now) ?? [])] : []);
}
