import { NextResponse, type NextRequest } from "next/server";
import { readFile } from "fs/promises";
import { basename, join } from "path";
import { getSettings } from "@/lib/settings";
import { trackCv } from "@/lib/cvTracking";
import { getUploadsDir } from "@/lib/uploads";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return serve(request);
}

export async function POST(request: NextRequest) {
  const fields = await request.formData().catch(() => null);
  return serve(request, { sessionId: fields?.get("sessionId"), pageKey: fields?.get("pageKey") });
}

async function serve(request: NextRequest, context?: { sessionId: unknown; pageKey: unknown }) {
  const cv = getSettings().about_cv;
  if (!cv) return new NextResponse("CV not available", { status: 404 });

  if (cv.startsWith("/uploads/")) {
    const filename = basename(cv);
    if (!filename || cv !== `/uploads/${filename}`) {
      return new NextResponse("CV not available", { status: 404 });
    }

    try {
      const content = await readFile(join(getUploadsDir(), filename));
      trackCv(request, "download", undefined, context);
      return new NextResponse(content, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": 'attachment; filename="Andrei-Stanescu-CV.pdf"',
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new NextResponse("CV not available", { status: 404 });
    }
  }

  if (!/^https?:\/\//i.test(cv)) {
    return new NextResponse("CV not available", { status: 404 });
  }

  const redirect = NextResponse.redirect(cv, 303);
  trackCv(request, "cv_redirect", undefined, context);
  return redirect;
}
