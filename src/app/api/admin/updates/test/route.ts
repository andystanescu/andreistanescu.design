import { NextRequest } from "next/server";
import { join } from "node:path";
import packageInfo from "../../../../../../package.json";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { readVerifiedStagedPackage } from "@/platform/updates/staging";
import { trustedUpdateKey } from "@/platform/updates/uploadValidation";
import { refreshTestJob, submitTestJob, testServiceConfiguration, type TestJob } from "@/platform/updates/testServiceClient";

export const runtime = "nodejs";
const key = "update_test_last_job";
const auth = (request: NextRequest) => verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(request: NextRequest) {
  if (!auth(request)) return reply({ error: "Sign in to view update tests." }, 401);
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  if (!row) return reply({ job: null });
  const job = JSON.parse(row.value) as TestJob & { stagedId: string };
  if (job.status !== "queued" && job.status !== "running") return reply({ job });
  const config = testServiceConfiguration(process.env);
  if (!config) return reply({ job, statusUnavailable: true });
  try {
    const latest = { ...await refreshTestJob(config, job), stagedId: job.stagedId };
    if (latest.status !== job.status || latest.message !== job.message) {
      db.prepare("UPDATE settings SET value = ? WHERE key = ? AND value = ?").run(JSON.stringify(latest), key, row.value);
    }
    return reply({ job: latest });
  } catch {
    return reply({ job, statusUnavailable: true });
  }
}

export async function POST(request: NextRequest) {
  if (!auth(request)) return reply({ error: "Sign in to test an update." }, 401);
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply({ error: "The request must come from this site." }, 403);
  const config = testServiceConfiguration(process.env), trustedKey = trustedUpdateKey(process.env.UPDATE_TRUSTED_PUBLIC_KEY), id = request.headers.get("x-staged-update-id") ?? "";
  if (!config || !trustedKey) return reply({ error: "The separate test service or its trusted keys have not been configured." }, 503);
  try {
    const update = readVerifiedStagedPackage(db, process.env.DATA_DIR?.trim() || join(process.cwd(), "data"), id, { trustedKey, currentVersion: packageInfo.version, nodeVersion: process.versions.node });
    const job: TestJob = await submitTestJob(config, { ...update, version: update.manifest.version, baselineVersion: packageInfo.version });
    db.exec("BEGIN IMMEDIATE");
    try {
      const staged = db.prepare("SELECT value FROM settings WHERE key = 'update_staged_package'").get() as { value: string } | undefined;
      if (!staged || JSON.parse(staged.value).id !== id) throw new Error("The staged package changed while the job was being submitted.");
      db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, JSON.stringify({ ...job, stagedId: id }));
      db.exec("COMMIT");
    } catch (error) { if (db.isTransaction) db.exec("ROLLBACK"); throw error; }
    return reply({ job });
  } catch (error) { return reply({ error: error instanceof Error && error.message.includes("staged") ? error.message : "The job could not be submitted or verified. No update has been applied." }, 502); }
}
