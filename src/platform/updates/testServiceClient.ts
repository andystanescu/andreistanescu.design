import { randomBytes } from "node:crypto";
import { localInstaller } from "./localInstallClient.ts";

export type TestJob = { id: string; status: "queued" | "running" | "passed" | "failed" | "cancelled"; updateSha256: string; baselineSha256: string; baselineVersion: string; version: string; createdAt: string; message: string };
export const BASELINE_UNAVAILABLE = "No approved build is available for the installed Core version. Contact the platform operator.";
export function testServiceConfiguration(env: NodeJS.ProcessEnv): { url: string; token: string; baselineHash?: string } | null {
  const local = localInstaller(env);
  if (local) return local;
  const value = env.UPDATE_TEST_SERVICE_URL?.trim(), token = env.UPDATE_TEST_SERVICE_TOKEN?.trim(), baselineHash = env.UPDATE_TEST_BASELINE_SHA256?.trim();
  if (!value || !token || token.length < 32 || (baselineHash && !/^[a-f0-9]{64}$/.test(baselineHash))) return null;
  try { const url = new URL(value); if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") return null; return { url: url.origin, token, baselineHash }; } catch { return null; }
}

export async function submitTestJob(config: NonNullable<ReturnType<typeof testServiceConfiguration>>, update: { bytes: Buffer; sha256: string; version: string; baselineVersion: string }, fetcher: typeof fetch = fetch): Promise<TestJob> {
  const id = randomBytes(16).toString("hex");
  const body = new Uint8Array(update.bytes.buffer as ArrayBuffer, update.bytes.byteOffset, update.bytes.byteLength);
  const headers = { "content-type": "application/zip", authorization: `Bearer ${config.token}`, "x-job-id": id, "x-update-sha256": update.sha256, "x-installed-core-version": update.baselineVersion, ...(config.baselineHash ? { "x-baseline-sha256": config.baselineHash } : {}) };
  const response = await fetcher(`${config.url}/jobs`, { method: "POST", headers, body, redirect: "error", signal: AbortSignal.timeout(30000) });
  if (response.status === 404) throw new Error(BASELINE_UNAVAILABLE);
  return readJob(response, { id, updateSha256: update.sha256, baselineSha256: config.baselineHash, baselineVersion: update.baselineVersion, version: update.version });
}

export async function refreshTestJob(config: NonNullable<ReturnType<typeof testServiceConfiguration>>, existing: TestJob, fetcher: typeof fetch = fetch) {
  if (!/^[a-f0-9]{32}$/.test(existing.id)) throw new Error("Invalid test job ID.");
  const response = await fetcher(`${config.url}/jobs/${existing.id}`, {
    headers: { authorization: `Bearer ${config.token}` }, cache: "no-store",
    redirect: "error", signal: AbortSignal.timeout(8_000),
  });
  const job = await readJob(response, existing);
  if (job.createdAt !== existing.createdAt) throw new Error("The job timestamp changed.");
  return job;
}

async function readJob(response: Response, expected: Pick<TestJob, "id" | "updateSha256" | "baselineVersion" | "version"> & { baselineSha256?: string }): Promise<TestJob> {
  if (!response.ok) throw new Error("The test service rejected the request or is unavailable.");
  if (!response.body) throw new Error("The test service returned an invalid response.");
  const reader = response.body.getReader(), chunks: Uint8Array[] = []; let size = 0;
  for (;;) { const chunk = await reader.read(); if (chunk.done) break; size += chunk.value.byteLength; if (size > 4096) { await reader.cancel(); throw new Error("The test service returned an invalid response."); } chunks.push(chunk.value); }
  const text = Buffer.concat(chunks, size).toString("utf8");
  let job: TestJob;
  try { job = JSON.parse(text); } catch { throw new Error("The test service returned an invalid response."); }
  if (!job || job.id !== expected.id || job.updateSha256 !== expected.updateSha256 || typeof job.baselineSha256 !== "string" || !/^[a-f0-9]{64}$/.test(job.baselineSha256) || (expected.baselineSha256 && job.baselineSha256 !== expected.baselineSha256) || job.baselineVersion !== expected.baselineVersion || job.version !== expected.version || !["queued", "running", "passed", "failed", "cancelled"].includes(job.status) || typeof job.message !== "string" || job.message.length > 1000 || typeof job.createdAt !== "string" || !Number.isFinite(Date.parse(job.createdAt))) throw new Error("The test service returned an unverified job response.");
  return { id: job.id, status: job.status, updateSha256: job.updateSha256, baselineSha256: job.baselineSha256, baselineVersion: job.baselineVersion, version: job.version, createdAt: job.createdAt, message: job.message };
}
