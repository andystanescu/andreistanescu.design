import { createPublicKey } from "node:crypto";
import { validateUpdatePackage } from "./validateUpdatePackage.ts";
import type { ValidatedUpdatePackage } from "./validateUpdatePackage.ts";
import type { StagedUpdate } from "./staging.ts";

export const MAX_UPDATE_BYTES = 50 * 1024 * 1024;

export function trustedUpdateKey(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  const key = value.trim().replace(/\\n/g, "\n").trim();
  try { return createPublicKey(key).asymmetricKeyType === "ed25519" ? key : null; } catch { return null; }
}

function reply(body: object, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Validate an authenticated, same-site ZIP before passing it to private staging. */
export async function validateUpload(request: Request, options: { authorized: boolean; trustedKey: string | null; currentVersion: string; nodeVersion: string; stagePackage?: (bytes: Buffer, manifest: ValidatedUpdatePackage) => StagedUpdate }): Promise<Response> {
  if (!options.authorized) return reply({ error: "Sign in to validate an update package." }, 401);
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply({ error: "The request must come from this site." }, 403);
  if (!options.trustedKey) return reply({ error: "The update signing key is not configured. Ask the site owner to configure it before uploading." }, 503);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/zip") return reply({ error: "Choose a ZIP update package." }, 415);
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_UPDATE_BYTES)) return reply({ error: "The package must be 50 MiB or smaller." }, 413);
  if (!request.body) return reply({ error: "Choose a ZIP update package." }, 400);
  const reader = request.body.getReader();
  // Browser ZIP uploads normally provide a length, so allocate only once. For
  // chunked requests, grow on demand while enforcing the same hard limit.
  let buffer = Buffer.allocUnsafe(length ? Math.max(1, Number(length)) : 64 * 1024);
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const nextSize = total + value.byteLength;
      if (nextSize > MAX_UPDATE_BYTES) { await reader.cancel(); return reply({ error: "The package must be 50 MiB or smaller." }, 413); }
      if (nextSize > buffer.length) {
        const grown = Buffer.allocUnsafe(Math.min(MAX_UPDATE_BYTES, Math.max(nextSize, buffer.length * 2)));
        buffer.copy(grown, 0, 0, total); buffer = grown;
      }
      buffer.set(value, total); total = nextSize;
    }
  } catch { return reply({ error: "The upload could not be read. Please try again." }, 400); }
  if (!total) return reply({ error: "The package is empty." }, 400);
  try {
    const bytes = buffer.subarray(0, total);
    const result = validateUpdatePackage(bytes, { trustedKey: options.trustedKey, currentVersion: options.currentVersion, nodeVersion: options.nodeVersion });
    if (options.stagePackage) {
      try { return reply({ staged: options.stagePackage(bytes, result) }, 200); }
      catch (error) { return reply({ error: error instanceof Error && error.message.includes("already staged") ? error.message : "The package could not be staged. Check the private storage configuration and try again." }, 409); }
    }
    return reply({ version: result.version, fileCount: result.files.length, minimumCore: result.minimumCore, minimumNode: result.minimumNode }, 200);
  } catch (error) {
    const message = error instanceof Error && !(error instanceof RangeError) ? error.message : "The ZIP is malformed or unsupported.";
    return reply({ error: message }, 400);
  }
}
