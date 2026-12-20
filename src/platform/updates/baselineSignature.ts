import { createHash, createPublicKey, verify } from "node:crypto";
import type { CandidateBaseline } from "./candidatePlan.ts";

const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024;
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** Trust only the independently configured key and the exact signed ZIP bytes. */
export function verifySignedBaseline(archive: Buffer, envelope: unknown, trustedKey: string): CandidateBaseline {
  if (!Buffer.isBuffer(archive) || archive.length < 1 || archive.length > MAX_ARCHIVE_BYTES) throw new Error("Invalid baseline archive size.");
  if (!envelope || typeof envelope !== "object") throw new Error("Invalid baseline signature envelope.");
  const { payload, signature } = envelope as Record<string, unknown>;
  if (typeof payload !== "string" || typeof signature !== "string" || payload.length > 16384 || !/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(signature)) throw new Error("Invalid baseline signature envelope.");
  const bytes = Buffer.from(payload, "base64url"), sig = Buffer.from(signature, "base64url");
  if (bytes.toString("base64url") !== payload || sig.toString("base64url") !== signature || sig.length !== 64) throw new Error("Invalid baseline signature envelope.");
  let valid = false;
  try { const key = createPublicKey(trustedKey); valid = key.asymmetricKeyType === "ed25519" && verify(null, bytes, key, sig); } catch { /* Invalid keys are not trusted. */ }
  if (!valid) throw new Error("Baseline signature could not be verified.");
  let parsed: unknown;
  try { parsed = JSON.parse(bytes.toString("utf8")); } catch { throw new Error("Invalid baseline descriptor."); }
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid baseline descriptor.");
  const data = parsed as Record<string, unknown>;
  if (data.kind !== "conscept-core-baseline" || data.format !== 1 || typeof data.coreVersion !== "string" || !VERSION.test(data.coreVersion) || typeof data.artifactSha256 !== "string" || !/^[a-f0-9]{64}$/.test(data.artifactSha256) || !Number.isSafeInteger(data.size) || data.size !== archive.length || !Array.isArray(data.extensions) || data.extensions.length !== 0) throw new Error("Invalid baseline descriptor.");
  if (createHash("sha256").update(archive).digest("hex") !== data.artifactSha256) throw new Error("Baseline archive does not match its signed descriptor.");
  return { format: 1, coreVersion: data.coreVersion, artifactSha256: data.artifactSha256, extensions: data.extensions as string[] };
}
