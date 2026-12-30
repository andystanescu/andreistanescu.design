"use client";

import { getSessionId, getSessionSource } from "@/lib/tabSession";
import { useEffect } from "react";

export function ContentViewTracker({ contentType, contentId }: { contentType: "article" | "case_study"; contentId: string }) {
  useEffect(() => {
    const source = getSessionSource(getSessionId());
    void fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "view", contentType, contentId, source }),
      keepalive: true,
    });
  }, [contentId, contentType]);
  return null;
}
