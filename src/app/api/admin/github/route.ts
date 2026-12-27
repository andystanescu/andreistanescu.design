import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { db } from "@/lib/db";
import { github, ConnectionError } from "@/platform/github/client";
import { readConnection, saveConnection } from "@/platform/github/store";

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  if (!verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value)) return reply({ error: "Sign in again." }, 401);
  if (request.headers.get("x-core-action") !== "github" ||
      ![null, "same-origin"].includes(request.headers.get("sec-fetch-site"))) return reply({ error: "Invalid request." }, 403);
  const body = await request.json().catch(() => null);
  if (!body || typeof body.action !== "string") return reply({ error: "Invalid request." }, 400);
  try {
    if (body.action === "disconnect") {
      saveConnection(db, null);
      return reply({ connection: null });
    }
    const api = github();
    if (body.action === "discover") return reply(await api.discover());
    if (body.action === "check") {
      const current = readConnection(db);
      if (!current) return reply({ connection: null });
      return reply({ connection: await api.verify(current.installation, current.repository, current.branch) });
    }
    const { installation, repository, branch } = body;
    if ([installation, repository].every(value => Number.isSafeInteger(value) && value > 0)) {
      if (body.action === "branches") return reply(await api.branches(installation, repository));
      if (body.action === "save" && typeof branch === "string" && branch) {
        const connection = await api.verify(installation, repository, branch);
        saveConnection(db, connection);
        return reply({ connection });
      }
    }
    return reply({ error: "Choose a repository and branch." }, 400);
  } catch (error) {
    return reply({ error: error instanceof ConnectionError ? error.message : "Could not verify the GitHub connection. Try again." }, 502);
  }
}
