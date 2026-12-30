import { minimumSample } from "./comparisonRules.ts";
import type { DatabaseSync } from "node:sqlite";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { intentTimeline, signalNames } from "./highIntent.ts";
import { sessionIdleMinutes } from "./sessionTiming.ts";

type Bucket = { key: string | null; sessions: number };
type Result = Bucket & { kind: "page" | "signal" | "count" };
type Reason = keyof typeof signalNames;

function outcome(completed: number, withoutEnquiry: number, active: number) {
  return {
    active, completed, withoutEnquiry, withEnquiry: completed - withoutEnquiry,
    withoutEnquiryRate: completed >= minimumSample ? withoutEnquiry / completed : null,
  };
}

export function completionCutoff(now: Date) {
  return new Date(now.getTime() - sessionIdleMinutes * 60_000).toISOString();
}

/** Optional boundary splits by session start without cutting off later events. */
export function dropOffJourneys(sql: string, split = false) {
  return `${sql}, views AS (
    SELECT session_id, MAX(id) AS last_view, MAX(page_key='/contact') AS reached_contact
    FROM events WHERE event_type='page_view' GROUP BY session_id
  ), last_trigger AS (
    SELECT session_id, MAX(id) AS last_id FROM triggers GROUP BY session_id
  ), journeys AS (
    SELECT ${split ? "s.started_at < datetime(?) AS prior," : ""}
      s.last_seen_at <= datetime(?) AS complete, o.first_enquiry IS NULL AS missing,
      q.first_intent IS NOT NULL AS interested, v.reached_contact, e.page_key, t.reason
    FROM selected a JOIN engagement_sessions s USING(session_id)
    LEFT JOIN outcomes o USING(session_id)
    LEFT JOIN qualified q USING(session_id)
    LEFT JOIN views v USING(session_id)
    LEFT JOIN engagement_events e ON e.id=v.last_view
    LEFT JOIN last_trigger l ON l.session_id=s.session_id
    LEFT JOIN triggers t ON t.session_id=s.session_id AND t.id=l.last_id
    WHERE a.measurement_version >= 2 AND (q.first_intent IS NOT NULL OR v.reached_contact=1)
  )`;
}

/** Read-only session outcomes. A missing enquiry does not establish abandonment. */
export function readDropOff(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const { sql, params } = intentTimeline(range, audience, now);
  const cutoff = completionCutoff(now);
  const rows = db.prepare(`${dropOffJourneys(sql)}, exits AS (
    SELECT page_key,reason FROM journeys WHERE complete AND interested AND missing
  )
  SELECT 'page' AS kind, page_key AS key, COUNT(*) AS sessions FROM exits GROUP BY page_key
  UNION ALL SELECT 'signal', reason, COUNT(*) FROM exits GROUP BY reason
  UNION ALL SELECT 'count','intentActive',COUNT(*) FROM journeys WHERE interested AND NOT complete
  UNION ALL SELECT 'count','intentComplete',COUNT(*) FROM journeys WHERE interested AND complete
  UNION ALL SELECT 'count','contactActive',COUNT(*) FROM journeys WHERE reached_contact AND NOT complete
  UNION ALL SELECT 'count','contactComplete',COUNT(*) FROM journeys WHERE reached_contact AND complete
  UNION ALL SELECT 'count','contactMissing',COUNT(*) FROM journeys WHERE reached_contact AND complete AND missing
  UNION ALL SELECT 'count','overlap',COUNT(*) FROM journeys WHERE reached_contact AND interested AND complete AND missing
  ORDER BY sessions DESC, key ASC`).all(...params, cutoff) as Result[];
  const counts = Object.fromEntries(rows.filter(row => row.kind === "count").map(row => [row.key, row.sessions]));
  const lastPages = rows.filter(row => row.kind === "page").map(row => ({ pageKey: row.key, sessions: row.sessions }));
  const lastSignals = rows.filter(row => row.kind === "signal").map(row => ({
    signal: signalNames[row.key as Reason], sessions: row.sessions,
  }));
  const missing = lastPages.reduce((sum, page) => sum + page.sessions, 0);
  return {
    highIntent: outcome(counts.intentComplete, missing, counts.intentActive),
    contact: outcome(counts.contactComplete, counts.contactMissing, counts.contactActive),
    highIntentWithoutEnquiryReachingContact: counts.overlap,
    lastPages, lastSignals,
  };
}
