import type { NextRequest } from "next/server";
import { join } from "node:path";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { localInstaller } from "@/platform/updates/localInstallClient";
import { readVerifiedStagedPackage } from "@/platform/updates/staging";
import { UPDATE_TEST_JOB_KEY } from "@/platform/updates/startStagedTest";
import { trustedUpdateKey } from "@/platform/updates/uploadValidation";
import packageInfo from "../../../../../../package.json";

export const runtime = "nodejs";
const reply = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const authorized = (request: NextRequest) => verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);

export async function GET(request: NextRequest) {
  if (!authorized(request)) return reply({ error: "Sign in to view the installation." }, 401);
  const config = localInstaller(process.env);
  if (!config) return reply({ error: "Automatic installation is not configured for this site." }, 503);
  try {
    const result = await fetch(`${config.url}/install`, { headers: { authorization: `Bearer ${config.token}` }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000) });
    if (!result.ok) throw new Error("Status unavailable.");
    return reply(await result.json());
  } catch {
    return reply({ error: "Could not check the installation yet." }, 502);
  }
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return reply({ error: "Sign in to install updates." }, 401);
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply({ error: "Use this site's Extensions page." }, 403);
  const config = localInstaller(process.env);
  const trustedKey = trustedUpdateKey(process.env.UPDATE_TRUSTED_PUBLIC_KEY);
  if (!config || !trustedKey) return reply({ error: "Automatic installation is not configured for this site." }, 503);
  const id = request.headers.get("x-staged-update-id") ?? "";
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(UPDATE_TEST_JOB_KEY) as { value: string } | undefined;
  try {
    const job = row ? JSON.parse(row.value) : null;
    const update = readVerifiedStagedPackage(db, process.env.DATA_DIR?.trim() || join(process.cwd(), "data"), id, { trustedKey, currentVersion: packageInfo.version, nodeVersion: process.versions.node });
    if (!job || job.status !== "passed" || job.stagedId !== id || job.updateSha256 !== update.sha256 || job.baselineVersion !== packageInfo.version || job.version !== update.manifest.version) {
      return reply({ error: "This staged ZIP must pass testing first." }, 409);
    }
    const result = await fetch(`${config.url}/install`, {
      method: "POST",
      headers: { authorization: `Bearer ${config.token}`, "content-type": "application/json" },
      body: JSON.stringify({ id: job.id, stagedId: id, sha256: update.sha256 }),
      redirect: "error", signal: AbortSignal.timeout(5000),
    });
    return reply(await result.json(), result.status);
  } catch {
    return reply({ error: "The installation could not be started." }, 502);
  }
}
