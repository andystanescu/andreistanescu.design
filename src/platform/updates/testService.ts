import { createHash, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { verifySignedBaseline } from "./baselineSignature.ts";
import { validateUpdatePackage } from "./validateUpdatePackage.ts";
import { planCandidateUpdate } from "./candidatePlan.ts";
import { createTestJobStore, type StoredJob } from "./testJobStore.ts";
import { assembleCandidate } from "./assembleCandidate.ts";

const MAX_BYTES = 50 * 1024 * 1024;
const ID = /^[a-f0-9]{32}$/;
const HASH = /^[a-f0-9]{64}$/;
export type BaselineArtifact = { baseline: Buffer; baselineEnvelope: unknown; baselineHash: string };
type Config = { token: string; baselineKey: string; updateKey: string; nodeVersion: string; db: DatabaseSync; run?: (candidate: ReturnType<typeof assembleCandidate>, job: StoredJob) => Promise<{ passed: boolean; message: string }> }
  & (BaselineArtifact | { resolveBaseline: (version: string) => Promise<BaselineArtifact | null> });
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const hash = (bytes: Buffer | string) => createHash("sha256").update(bytes).digest();

/** Single-tenant service interface. Candidate code executes only through the configured remote runner. */
export function createTestService(config: Config) {
  if (config.token.length < 32) throw new Error("A test service token is required.");
  const fixed = "baseline" in config ? verifySignedBaseline(config.baseline, config.baselineEnvelope, config.baselineKey) : null;
  if (fixed && "baselineHash" in config && fixed.artifactSha256 !== config.baselineHash) throw new Error("The signed baseline does not match the pinned baseline hash.");
  const jobs = createTestJobStore(config.db);
  config.db.exec("CREATE TABLE IF NOT EXISTS update_core_baseline_pins (version TEXT PRIMARY KEY, sha256 TEXT NOT NULL)");
  function pinBaseline(version: string, sha256: string) {
    config.db.prepare("INSERT OR IGNORE INTO update_core_baseline_pins (version, sha256) VALUES (?, ?)").run(version, sha256);
    const pin = config.db.prepare("SELECT sha256 FROM update_core_baseline_pins WHERE version = ?").get(version);
    if (pin?.sha256 !== sha256) throw new Error("This Core version is already pinned to a different baseline.");
  }
  if (fixed) pinBaseline(fixed.coreVersion, fixed.artifactSha256);
  jobs.recoverInterrupted();
  const expectedToken = hash(`Bearer ${config.token}`);
  return async function handle(request: Request): Promise<Response> {
    if (!timingSafeEqual(hash(request.headers.get("authorization") ?? ""), expectedToken)) return reply({ error: "Unauthorized." }, 401);
    const url = new URL(request.url);
    if (request.method === "GET" && /^\/jobs\/[a-f0-9]{32}$/.test(url.pathname)) {
      const id = url.pathname.slice(6);
      const job = jobs.get(id);
      return job ? reply(job) : reply({ error: "Job not found." }, 404);
    }
    if (request.method !== "POST" || url.pathname !== "/jobs") return reply({ error: "Not found." }, 404);
    const id = request.headers.get("x-job-id") ?? "", expectedUpdate = request.headers.get("x-update-sha256") ?? "", expectedBaseline = request.headers.get("x-baseline-sha256") ?? "";
    const installedVersion = request.headers.get("x-installed-core-version") ?? (fixed?.artifactSha256 === expectedBaseline ? fixed?.coreVersion : "") ?? "";
    if (!ID.test(id) || !HASH.test(expectedUpdate) || !VERSION.test(installedVersion) || (expectedBaseline && !HASH.test(expectedBaseline)) || request.headers.get("content-type") !== "application/zip") return reply({ error: "Invalid job request." }, 400);
    const existing = jobs.get(id);
    if (existing) return existing.updateSha256 === expectedUpdate && existing.baselineVersion === installedVersion && (!expectedBaseline || existing.baselineSha256 === expectedBaseline) ? reply(existing) : reply({ error: "Job identifier is already in use." }, 409);
    const length = request.headers.get("content-length");
    if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BYTES)) return reply({ error: "Package exceeds the size limit." }, 413);
    if (!request.body) return reply({ error: "Package is missing." }, 400);
    const reader = request.body.getReader(); let total = 0; let bytes = Buffer.allocUnsafe(length ? Math.max(1, Number(length)) : 64 * 1024);
    try {
      for (;;) {
        const chunk = await reader.read(); if (chunk.done) break;
        const next = total + chunk.value.byteLength;
        if (next > MAX_BYTES) { await reader.cancel(); return reply({ error: "Package exceeds the size limit." }, 413); }
        if (next > bytes.length) { const grown = Buffer.allocUnsafe(Math.min(MAX_BYTES, Math.max(next, bytes.length * 2))); bytes.copy(grown, 0, 0, total); bytes = grown; }
        bytes.set(chunk.value, total); total = next;
      }
    } catch { return reply({ error: "Package could not be read." }, 400); }
    bytes = bytes.subarray(0, total);
    if (hash(bytes).toString("hex") !== expectedUpdate) return reply({ error: "Package hash does not match." }, 400);
    let artifact: BaselineArtifact | null;
    try {
      validateUpdatePackage(bytes, { trustedKey: config.updateKey, currentVersion: installedVersion, nodeVersion: config.nodeVersion });
    } catch {
      return reply({ error: "The signed package is invalid or incompatible with the installed Core version." }, 422);
    }
    try {
      artifact = "resolveBaseline" in config ? await config.resolveBaseline(installedVersion) : fixed?.coreVersion === installedVersion ? config : null;
    } catch {
      return reply({ error: "The approved Core baseline could not be loaded." }, 503);
    }
    if (!artifact) return reply({ error: "No approved baseline is available for the installed Core version." }, 404);
    let baseline;
    try {
      baseline = fixed ?? verifySignedBaseline(artifact.baseline, artifact.baselineEnvelope, config.baselineKey);
      if (baseline.coreVersion !== installedVersion || baseline.artifactSha256 !== artifact.baselineHash || (expectedBaseline && baseline.artifactSha256 !== expectedBaseline)) throw new Error("Baseline mismatch.");
      pinBaseline(baseline.coreVersion, baseline.artifactSha256);
    } catch {
      return reply({ error: "The approved Core baseline failed verification." }, 503);
    }
    let version: string;
    let candidate: ReturnType<typeof assembleCandidate> | undefined;
    try {
      if (config.run) {
        candidate = assembleCandidate({ ...config, ...artifact, update: bytes });
        version = candidate.manifest.version;
      } else {
        const update = validateUpdatePackage(bytes, { trustedKey: config.updateKey, currentVersion: baseline.coreVersion, nodeVersion: config.nodeVersion });
        planCandidateUpdate(update, baseline);
        version = update.version;
      }
    } catch { return reply({ error: "The signed package is invalid or incompatible with the baseline." }, 422); }
    const job: StoredJob = { id, status: "queued", updateSha256: expectedUpdate, baselineSha256: baseline.artifactSha256, baselineVersion: baseline.coreVersion, version, createdAt: new Date().toISOString(), message: "Preparing test." };
    try { if (!jobs.reserve(job)) return reply({ error: "Another test is active." }, 409); }
    catch { return reply({ error: "Job could not be recorded. Retry using the same job identifier." }, 409); }
    if (config.run && candidate) {
      const running = jobs.transition(id, "running", "Building and checking the update with a separate test database.");
      if (!running) return reply({ error: "Job could not be started." }, 500);
      void config.run(candidate, running).then(
        ({ passed, message }) => jobs.transition(id, passed ? "passed" : "failed", message),
        () => jobs.transition(id, "failed", "The isolated runner could not complete the build."),
      ).catch(() => console.error(`Could not persist result for update test ${id}.`));
      return reply(running, 202);
    }
    const result = jobs.transition(id, "failed", "No isolated build runner is configured. No build, migration or page checks were run.");
    if (!result) return reply({ error: "Job could not be completed." }, 500);
    return reply(result, 201);
  };
}
