import { sessionIdleMinutes } from "./sessionTiming.ts";

const key = "conscept_engagement_session";
const idleLimit = sessionIdleMinutes * 60 * 1000;
let written = 0;
let memory: { id: string; last: number } | undefined;

// Only navigation and activity touch the clock. Background samples must not keep a tab alive.
export function getSessionId(now = Date.now()) {
  let session = memory;
  if (!session) {
    try {
      const id = sessionStorage.getItem(key);
      const last = Number(sessionStorage.getItem(key + "_last"));
      if (id && last) session = { id, last };
    } catch { /* Storage may be disabled. */ }
  }
  const id = session && now >= session.last && now - session.last < idleLimit
    ? session.id : crypto.randomUUID();
  memory = { id, last: now };
  try {
    if (session?.id !== id) sessionStorage.setItem(key, id);
    if (session?.id !== id || now - written >= 1000) {
      sessionStorage.setItem(key + "_last", String(now));
      written = now;
    }
  } catch { /* Keep the in-memory session across client navigations. */ }
  return id;
}
