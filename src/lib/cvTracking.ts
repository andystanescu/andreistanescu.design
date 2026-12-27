import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./auth";
import { recordAnalyticsEvent } from "./analytics";
import type { CvPurpose } from "./cvHighlights";
import { cvVersion, type CvMetric } from "./cvMetrics";

export function trackCv(request: NextRequest, event: CvMetric, purpose?: CvPurpose) {
  try {
    if (request.method === "HEAD" || request.headers.has("next-router-prefetch") ||
        request.headers.get("purpose") === "prefetch" || request.headers.get("sec-purpose")?.includes("prefetch") ||
        verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value)) return;
    recordAnalyticsEvent(event, "cv", cvVersion(purpose));
  } catch {
    // A reporting failure must not prevent delivery of a CV.
    console.warn("Could not record CV activity.");
  }
}
