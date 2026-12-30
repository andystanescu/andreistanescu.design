import type { NextRequest } from "next/server";
import { publishedCv } from "@/lib/cvPublication";
import { trackCv } from "@/lib/cvTracking";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.purpose !== "string" ||
      !["cv_select", "cv_preview", "cv_pdf_preview"].includes(body.event)) return new Response(null, { status: 400 });
  const cv = publishedCv();
  const purpose = cv?.purposes.find(item => item.id === body.purpose);
  if (!cv || (body.purpose && !purpose)) return new Response(null, { status: 404 });
  trackCv(request, body.event, purpose, body);
  return new Response(null, { status: 204 });
}
