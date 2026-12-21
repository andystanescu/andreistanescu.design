import { createPublicKey, verify } from "node:crypto";

/** A release descriptor is authenticated before any of its fields are trusted. */
export type ReleaseManifest = {
  version: string;
  packageUrl: string;
  sha256: string;
  size: number;
  notes: string[];
};

const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_PACKAGE_BYTES = 50 * 1024 * 1024;
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function verifyReleaseManifest(envelope: unknown, trustedKey: string): ReleaseManifest {
  if (!envelope || typeof envelope !== "object") throw new Error("Invalid release envelope.");
  const { payload, signature } = envelope as Record<string, unknown>;
  if (typeof payload !== "string" || typeof signature !== "string" || payload.length > MAX_MANIFEST_BYTES * 2 || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(signature)) throw new Error("Invalid release envelope.");
  const bytes = Buffer.from(payload, "base64url");
  const signatureBytes = Buffer.from(signature, "base64url");
  if (bytes.length > MAX_MANIFEST_BYTES || signatureBytes.length !== 64) throw new Error("Invalid release envelope.");
  const key = createPublicKey(trustedKey);
  if (key.asymmetricKeyType !== "ed25519" || !verify(null, bytes, key, signatureBytes)) throw new Error("Release signature could not be verified.");
  let manifest: unknown;
  try { manifest = JSON.parse(bytes.toString("utf8")); } catch { throw new Error("Invalid release manifest."); }
  if (!manifest || typeof manifest !== "object") throw new Error("Invalid release manifest.");
  const value = manifest as Record<string, unknown>;
  if (typeof value.version !== "string" || !VERSION.test(value.version) || typeof value.packageUrl !== "string" || typeof value.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(value.sha256) || !Number.isSafeInteger(value.size) || (value.size as number) < 1 || (value.size as number) > MAX_PACKAGE_BYTES || !Array.isArray(value.notes) || value.notes.length > 20 || value.notes.some((note) => typeof note !== "string" || note.length > 500)) throw new Error("Invalid release manifest.");
  let url: URL;
  try { url = new URL(value.packageUrl); } catch { throw new Error("Invalid release package URL."); }
  if (url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error("Invalid release package URL.");
  return { version: value.version, packageUrl: url.href, sha256: value.sha256, size: value.size as number, notes: value.notes as string[] };
}

export function compareReleaseVersions(a: string, b: string): number {
  if (!VERSION.test(a) || !VERSION.test(b)) throw new Error("Invalid release version.");
  const left = a.split(".").map(BigInt);
  const right = b.split(".").map(BigInt);
  for (let i = 0; i < 3; i++) if (left[i] !== right[i]) return left[i] > right[i] ? 1 : -1;
  return 0;
}
/** Shared compatibility policy for the packager and signed ZIP validator. */
export function validateSupportedCoreVersions(value: unknown, minimum: string, target: string): string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100
    || value.some((version) => typeof version !== "string")
    || new Set(value).size !== value.length) {
    throw new Error("Declare one to 100 unique supported Core versions.");
  }
  const versions: string[] = [...value];
  versions.sort(compareReleaseVersions);
  if (versions[0] !== minimum || versions.some((version) => compareReleaseVersions(version, target) >= 0)) {
    throw new Error("Supported Core versions must start at minimumCore and be older than the update.");
  }
  return versions;
}
