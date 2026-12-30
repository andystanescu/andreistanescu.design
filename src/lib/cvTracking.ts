import { randomUUID } from "node:crypto";
import { MEASUREMENT_VERSION } from "./engagementMeasurement";
import { journeyCountryFromHeaders } from "./journeyContext";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./auth";
import { recordAnalyticsEvent, recordEngagementBatch } from "./analytics";
import type { CvPurpose } from "./cvHighlights";
import { cvVersion, type CvMetric } from "./cvMetrics";

export function trackCv(request: NextRequest, event: CvMetric, purpose?: CvPurpose, context?: { sessionId?: unknown; pageKey?: unknown }) {
  try {
    if (request.method === "HEAD" || request.headers.has("next-router-prefetch") ||
        request.headers.get("purpose") === "prefetch" || request.headers.get("sec-purpose")?.includes("prefetch") ||
        verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value)) return;
    const eventId = randomUUID();
    recordAnalyticsEvent(event, "cv", cvVersion(purpose), undefined, eventId);
    if (typeof context?.sessionId !== "string") return;
    const preview = context.pageKey === "/about/cv";
    recordEngagementBatch(context.sessionId, [{
      eventId, type: "action", pageKey: preview ? "/about/cv" : "/about",
      contentType: preview ? "page" : "about", detail: event === "download" ? "cv_served" : event,
    }], request.headers.get("user-agent") || "", "Direct", MEASUREMENT_VERSION, true, journeyCountryFromHeaders(request.headers));
  } catch {
    // A reporting failure must not prevent delivery of a CV.
    console.warn("Could not record CV activity.");
  }
}
