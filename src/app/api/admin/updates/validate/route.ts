import { NextRequest } from "next/server";
import packageInfo from "../../../../../../package.json";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { trustedUpdateKey, validateUpload } from "@/platform/updates/uploadValidation";
import { discardStagedUpdate, readStagedUpdate, stageUpdate } from "@/platform/updates/staging";
import { db } from "@/lib/db";
import { join } from "node:path";
import { UPDATE_TEST_JOB_KEY } from "@/platform/updates/startStagedTest";

export const runtime = "nodejs";
const dataDir = () => process.env.DATA_DIR?.trim() || join(process.cwd(), "data");
const authorized = (request: NextRequest) => verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);

export async function POST(request: NextRequest) {
  const trustedKey = trustedUpdateKey(process.env.UPDATE_TRUSTED_PUBLIC_KEY);
  return validateUpload(request, {
    authorized: authorized(request),
    trustedKey,
    currentVersion: packageInfo.version,
    nodeVersion: process.versions.node,
    stagePackage: (bytes, manifest) => stageUpdate(db, dataDir(), bytes, manifest),
  });
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return Response.json({ error: "Sign in to review staged updates." }, { status: 401 });
  const staged = readStagedUpdate(db, dataDir(), { trustedKey: trustedUpdateKey(process.env.UPDATE_TRUSTED_PUBLIC_KEY), currentVersion: packageInfo.version, nodeVersion: process.versions.node });
  return Response.json({ staged }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  if (!authorized(request)) return Response.json({ error: "Sign in to discard an update." }, { status: 401 });
  if (request.headers.get("sec-fetch-site") === "cross-site") return Response.json({ error: "The request must come from this site." }, { status: 403 });
  const id = request.headers.get("x-staged-update-id") ?? "";
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(UPDATE_TEST_JOB_KEY) as { value: string } | undefined;
  if (row) {
    const job = JSON.parse(row.value) as { stagedId: string; status: string };
    if (job.stagedId === id && (job.status === "queued" || job.status === "running")) {
      return Response.json({ error: "Wait for the isolated test to finish before discarding this package." }, { status: 409 });
    }
  }
  try { discardStagedUpdate(db, dataDir(), id); return Response.json({ discarded: true }, { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : "The staged update could not be discarded." }, { status: 409 }); }
}
