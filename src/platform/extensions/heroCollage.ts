import type { DatabaseSync } from "node:sqlite";
import type { HeroCollageItem, PlatformExtension } from "./contract";

/** An absent or disabled extension is never queried. */
export function extensionHeroCollageItems(extensions: readonly PlatformExtension[], db: DatabaseSync, now: string): HeroCollageItem[] {
  return extensions.flatMap((extension) => extension.isEnabled() ? [...(extension.heroCollageItems?.(db, now) ?? [])] : []);
}
