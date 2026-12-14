import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "./contract";

export function collectServiceEvidence(db: DatabaseSync, extensions: readonly PlatformExtension[], categoryNames: readonly string[], now: string) {
  return extensions.flatMap((extension) => extension.isEnabled() ? extension.serviceEvidence?.(db, categoryNames, now) ?? [] : []);
}
