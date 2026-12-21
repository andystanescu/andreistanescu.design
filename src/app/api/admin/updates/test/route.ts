import { NextRequest } from "next/server";
import packageInfo from "../../../../../../package.json";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { trustedUpdateKey } from "@/platform/updates/uploadValidation";
import { BASELINE_UNAVAILABLE, refreshTestJob, testServiceConfiguration, type TestJob } from "@/platform/updates/testServiceClient";
import { startStagedTest, UPDATE_TEST_JOB_KEY as key } from "@/platform/updates/startStagedTest";

export const runtime = "nodejs";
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
    return reply({ job: await startStagedTest(id, trustedKey, packageInfo.version) });
  } catch (error) { return reply({ error: error instanceof Error && (error.message === BASELINE_UNAVAILABLE || error.message.includes("staged")) ? error.message : "The job could not be submitted or verified. No update has been applied." }, 502); }
}
