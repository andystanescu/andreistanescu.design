import type { DatabaseSync } from "node:sqlite";
import { conversionRate } from "./conversionFunnel.ts";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { intentTimeline } from "./highIntent.ts";

export function emptyCounts() {
  return {
    sessions: 0, engaged: 0, deep: 0, eligible: 0, highIntent: 0,
    enquiries: 0, converted: 0, convertedAfterIntent: 0,
    served: 0, considered: 0, compared: 0, unlocked: 0,
    cvDownloads: 0, cvDownloadSessions: 0, caseUnlocks: 0, caseUnlockSessions: 0,
  };
}

export type Counts = ReturnType<typeof emptyCounts>;
export const fields = Object.keys(emptyCounts()) as (keyof Counts)[];

export function add(target: Counts, row: Counts) {
  for (const key of fields) target[key] += row[key];
}

export function metrics(counts: Counts) {
  const { sessions, engaged, eligible, highIntent, converted, convertedAfterIntent } = counts;
  return {
    ...counts,
    excluded: sessions - eligible,
    engagementRate: conversionRate(engaged, sessions),
    highIntentRate: conversionRate(highIntent, eligible),
    conversionRate: conversionRate(converted, eligible),
    enquiryRateAfterIntent: conversionRate(convertedAfterIntent, highIntent),
  };
}

/** Reduce actions to one row per session before grouping by source or time. */
export type Timeline = { start: number | null; days: number };

export function timeBucket(timeline: Timeline) {
  return timeline.start === null
    ? { sql: "strftime('%Y-%m',s.started_at) AS bucket", params: [] }
    : { sql: "MIN(?, CAST((unixepoch(s.started_at) - ?) / 86400 AS INTEGER)) AS bucket",
        params: [timeline.days * 2 - 1, timeline.start / 1000] };
}

export function performanceRows(db: DatabaseSync, range: OverviewRange, audience: Audience, now: Date):
  IterableIterator<Counts & { source: string; country: string }>;
export function performanceRows(db: DatabaseSync, range: OverviewRange, audience: Audience, now: Date, timeline: Timeline):
  IterableIterator<Counts & { source: string; bucket: number | string }>;
export function performanceRows(db: DatabaseSync, range: OverviewRange, audience: Audience, now: Date, timeline?: Timeline) {
  const { sql, params } = intentTimeline(range, audience, now, undefined, timeline?.start);
  const time = timeline && timeBucket(timeline);
  const dimensions = time ? "s.source, " + time.sql : "s.source, s.country";
  const bounds = time?.params ?? [];
  // Include historical linked actions and post-enquiry activity in action totals.
  // Only the shared qualification timeline can assign pre-enquiry intent.
  return db.prepare(`${sql}, actions AS (
    SELECT e.session_id,
      SUM(e.detail='contact_submission') AS forms,
      SUM(e.detail='cv_served') AS downloads,
      SUM(e.detail='case_unlock' AND e.content_type='case_study') AS unlocks
    FROM selected JOIN engagement_events e USING(session_id)
    WHERE e.event_type='action' AND e.created_at<=datetime(?)
      AND e.detail IN ('contact_submission','cv_served','case_unlock')
    GROUP BY e.session_id
  )
  SELECT ${dimensions}, COUNT(*) AS sessions,
    SUM(s.engagement_level IN ('engaged','deep')) AS engaged,
    SUM(s.engagement_level='deep') AS deep,
    SUM(a.measurement_version>=2) AS eligible,
    COALESCE(SUM(q.served),0) AS served, COALESCE(SUM(q.considered),0) AS considered,
    COALESCE(SUM(q.compared),0) AS compared, COALESCE(SUM(q.unlocked),0) AS unlocked,
    COUNT(q.first_intent) AS highIntent,
    COALESCE(SUM(x.forms),0) AS enquiries,
    COUNT(o.first_enquiry) AS converted,
    COUNT(CASE WHEN o.first_enquiry IS NOT NULL THEN q.first_intent END) AS convertedAfterIntent,
    COALESCE(SUM(x.downloads),0) AS cvDownloads,
    COUNT(CASE WHEN x.downloads>0 THEN 1 END) AS cvDownloadSessions,
    COALESCE(SUM(x.unlocks),0) AS caseUnlocks,
    COUNT(CASE WHEN x.unlocks>0 THEN 1 END) AS caseUnlockSessions
  FROM selected a JOIN engagement_sessions s USING(session_id)
  LEFT JOIN actions x USING(session_id)
  LEFT JOIN qualified q USING(session_id)
  LEFT JOIN outcomes o USING(session_id)
  GROUP BY ${timeline ? "s.source, bucket" : "s.source, s.country"}`).iterate(...params, now.toISOString(), ...bounds) as IterableIterator<Counts & ({ source: string; country: string } | { source: string; bucket: number | string })>;
}
