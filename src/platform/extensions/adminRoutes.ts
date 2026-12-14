import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "./contract";

type Claim = { prefix: string; extension_id: string };
const within = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/** Claims are retained on removal and may not overlap another extension. */
export function registerExtensionAdminRoutes(db: DatabaseSync, extensions: readonly PlatformExtension[]) {
  const existing = db.prepare("SELECT prefix, extension_id FROM extension_admin_route_owners").all() as Claim[];
  const insert = db.prepare("INSERT OR IGNORE INTO extension_admin_route_owners (prefix, extension_id) VALUES (?, ?)");
  for (const extension of extensions) for (const prefix of extension.adminRoutePrefixes ?? []) {
    const conflict = existing.find((claim) => claim.extension_id !== extension.id && (within(prefix, claim.prefix) || within(claim.prefix, prefix)));
    if (conflict) throw new Error(`Admin route ${prefix} is already owned by ${conflict.extension_id}`);
    insert.run(prefix, extension.id);
    existing.push({ prefix, extension_id: extension.id });
  }
}

/** Unknown routes retain normal Core authentication; absent owners stay unavailable. */
export function extensionAdminRouteAvailable(db: DatabaseSync, extensions: readonly PlatformExtension[], pathname: string): boolean {
  const claims = db.prepare("SELECT prefix, extension_id FROM extension_admin_route_owners").all() as Claim[];
  return !claims.some((claim) => within(pathname, claim.prefix) && !extensions.some((extension) => extension.id === claim.extension_id && extension.isEnabled()));
}
