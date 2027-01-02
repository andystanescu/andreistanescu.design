import { publishedCv } from "@/lib/cvPublication";
import { personaliseCv } from "@/lib/cvDraft";
import { cvPdf } from "@/lib/cvPdf";
import { trackCv } from "@/lib/cvTracking";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  return serve(request);
}

export async function POST(request: NextRequest) {
  const fields = await request.formData().catch(() => null);
  return serve(request, { sessionId: fields?.get("sessionId"), pageKey: fields?.get("pageKey") });
}

async function serve(request: NextRequest, context?: { sessionId: unknown; pageKey: unknown }) {
  const cv = publishedCv();
  if (!cv) return new Response("Not found", { status: 404 });
  const params = new URL(request.url).searchParams;
  const purpose = cv.purposes.find(item => item.id === params.get("purpose"));
  if (params.get("purpose") && !purpose) return new Response("Unknown CV purpose", { status: 404 });
  const inline = params.get("preview") === "1";
  const response = await cvPdf(personaliseCv(cv.draft, cv.sources, purpose?.id ?? "", purpose), cv.sources, cv.author,
    purpose?.name ?? "", inline);
  if (!inline && response.ok) trackCv(request, "download", purpose, context);
  return response;
}
