import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "./contract";

type Claim = { kind: "route" | "anchor"; destination: string; extension_id: string };
const overlaps = (left: string, right: string) => left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`);

/** Keep old claims and reject competing ownership, including overlapping routes. */
export function registerHomepageDestinations(db: DatabaseSync, extensions: readonly PlatformExtension[]) {
  const existing = db.prepare("SELECT kind, destination, extension_id FROM extension_destination_owners").all() as Claim[];
  const insert = db.prepare("INSERT OR IGNORE INTO extension_destination_owners (kind, destination, extension_id) VALUES (?, ?, ?)");
  for (const extension of extensions) {
    const claims: Claim[] = [
      ...(extension.homepageDestinations?.routePrefixes ?? []).map((destination) => ({ kind: "route" as const, destination: destination.toLowerCase(), extension_id: extension.id })),
      ...(extension.homepageDestinations?.anchors ?? []).map((destination) => ({ kind: "anchor" as const, destination: destination.toLowerCase(), extension_id: extension.id })),
    ];
    for (const claim of claims) {
      const conflict = existing.find((other) => other.kind === claim.kind && other.extension_id !== claim.extension_id && (claim.kind === "route" ? overlaps(other.destination.toLowerCase(), claim.destination) : other.destination.toLowerCase() === claim.destination));
      if (conflict) throw new Error(`Homepage destination ${claim.destination} is already owned by ${conflict.extension_id}`);
      insert.run(claim.kind, claim.destination, claim.extension_id);
      existing.push(claim);
    }
  }
}

/** Leave external links and unrelated local links untouched. */
export function homepageDestinationAvailable(href: string, extensions: readonly PlatformExtension[], db: DatabaseSync): boolean {
  const value = href.trim();
  if (!value || (!value.startsWith("/") && !value.startsWith("#")) || value.startsWith("//")) return true;
  const destination = new URL(value, "https://portfolio.invalid/");
  const pathname = destination.pathname.toLowerCase();
  const anchor = destination.hash.slice(1).toLowerCase();
  const claims = db.prepare("SELECT kind, destination, extension_id FROM extension_destination_owners").all() as Claim[];
  return !claims.some((claim) => {
    const owned = claim.destination.toLowerCase();
    const matches = claim.kind === "route" ? pathname === owned || pathname.startsWith(`${owned}/`) : pathname === "/" && anchor === owned;
    return matches && !extensions.some((extension) => extension.id === claim.extension_id && extension.isEnabled());
  });
}
