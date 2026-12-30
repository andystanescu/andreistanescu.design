import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { randomUUID } from "crypto";
import { recordEngagementBatch } from "@/lib/analytics";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import { MEASUREMENT_VERSION } from "@/lib/engagementMeasurement";
import { journeyCountryFromHeaders } from "@/lib/journeyContext";
import { accessLifetime, accessReference, passwordEntries, caseStudyAccessCookieName, createCaseStudyAccessToken } from "@/lib/caseStudyAccess";

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const study = db.prepare("SELECT password_required, password_hashes, published FROM case_studies WHERE slug = ?").get(slug) as { password_required: number; password_hashes: string; published: number } | undefined;
  if (!study || !study.published || !study.password_required) return NextResponse.redirect(new URL(`/work/${encodeURIComponent(slug)}`, request.url), 303);
  const hashes = passwordEntries(study.password_hashes).map(entry => entry.hash);
  let reference = "";
  for (const hash of hashes) {
    if (await bcrypt.compare(password, hash)) {
      reference = accessReference(slug, hash);
      break;
    }
  }
  if (!reference) {
    if (request.headers.get("x-card-unlock") === "1") return NextResponse.json({ error: "That password didn’t work. Check it and try again, or ask me for a new one." }, { status: 401 });
    return NextResponse.redirect(new URL(`/work/${encodeURIComponent(slug)}?accessError=1`, request.url), 303);
  }
  const response = request.headers.get("x-card-unlock") === "1"
    ? NextResponse.json({ unlocked: true })
    : NextResponse.redirect(new URL(`/work/${encodeURIComponent(slug)}`, request.url), 303);
  response.cookies.set(caseStudyAccessCookieName(slug), createCaseStudyAccessToken(slug, hashes, reference), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: accessLifetime, path: "/" });
  const sessionId = form.get("engagementSession");
  if (typeof sessionId === "string" && !verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value)) {
    try {
      recordEngagementBatch(sessionId, [{
        eventId: randomUUID(), type: "action", pageKey: "/work/" + slug,
        contentType: "case_study", contentId: reference, detail: "case_unlock",
      }], request.headers.get("user-agent") || "", "Direct", MEASUREMENT_VERSION, true, journeyCountryFromHeaders(request.headers));
    } catch { console.warn("Could not record the case study unlock."); }
  }
  return response;
}
