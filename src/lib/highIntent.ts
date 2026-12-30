import type { DatabaseSync } from "node:sqlite";
import { audienceSql, type Audience, type OverviewRange } from "./engagementOverview.ts";

export const highIntentRules = {
  version: 1,
  contactSeconds: 10,
  studySeconds: 60,
  distinctStudies: 2,
} as const;

type IntentCounts = {
  sessions: number;
  eligible: number;
  highIntent: number;
  cvServed: number;
  contactConsidered: number;
  workCompared: number;
  converted: number;
  convertedAfterIntent: number;
};

/** Only signals recorded before the first accepted enquiry can predict that enquiry. */
export function readHighIntent(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const start = range === "all" ? null : new Date(now.getTime() - Number(range.slice(0, -1)) * 86_400_000).toISOString();
  const counts = db.prepare(`
    WITH selected AS (
      SELECT session_id, measurement_version FROM engagement_sessions
      WHERE actor_class ${audienceSql(audience)} AND started_at <= datetime(?)
        AND (? IS NULL OR started_at >= datetime(?))
    ), events AS (
      SELECT e.session_id, e.id, e.page_key, e.content_type, e.event_type, e.detail, e.value,
        MIN(CASE WHEN e.event_type='action' AND e.detail='contact_submission' THEN e.id END)
          OVER (PARTITION BY e.session_id) AS enquiry,
        MIN(CASE WHEN e.event_type='action' AND e.detail='contact_cta' THEN e.id END)
          OVER (PARTITION BY e.session_id) AS contact_click
      FROM selected s JOIN engagement_events e USING(session_id)
      WHERE s.measurement_version >= 2 AND e.event_type IN ('attention','action')
        AND e.created_at <= datetime(?)
    ), pages AS (
      SELECT session_id, page_key, MAX(enquiry IS NOT NULL) AS converted,
        MAX(CASE WHEN event_type='action' AND detail='cv_served' AND (enquiry IS NULL OR id<enquiry) THEN 1 ELSE 0 END) AS served,
        SUM(CASE WHEN event_type='attention' AND page_key='/contact' AND id>contact_click
          AND (enquiry IS NULL OR id<enquiry) THEN value ELSE 0 END) AS contact_seconds,
        SUM(CASE WHEN event_type='attention' AND content_type='case_study'
          AND (enquiry IS NULL OR id<enquiry) THEN value ELSE 0 END) AS study_seconds
      FROM events GROUP BY session_id, page_key
    ), signals AS (
      SELECT session_id, MAX(converted) AS converted, MAX(served) AS served,
        MAX(contact_seconds) >= ? AS considered, SUM(study_seconds >= ?) >= ? AS compared
      FROM pages GROUP BY session_id
    ), qualified AS (
      SELECT *, served OR considered OR compared AS intent FROM signals
    )
    SELECT COUNT(*) AS sessions, COUNT(CASE WHEN measurement_version >= 2 THEN 1 END) AS eligible,
      COUNT(CASE WHEN intent THEN 1 END) AS highIntent,
      COUNT(CASE WHEN served THEN 1 END) AS cvServed,
      COUNT(CASE WHEN considered THEN 1 END) AS contactConsidered,
      COUNT(CASE WHEN compared THEN 1 END) AS workCompared,
      COUNT(CASE WHEN converted THEN 1 END) AS converted,
      COUNT(CASE WHEN converted AND intent THEN 1 END) AS convertedAfterIntent
    FROM selected LEFT JOIN qualified USING(session_id)
  `).get(now.toISOString(), start, start, now.toISOString(), highIntentRules.contactSeconds,
    highIntentRules.studySeconds, highIntentRules.distinctStudies) as IntentCounts;
  return {
    ...counts,
    highIntentRate: counts.eligible >= 20 ? counts.highIntent / counts.eligible : null,
    enquiryRateAfterIntent: counts.highIntent >= 20 ? counts.convertedAfterIntent / counts.highIntent : null,
  };
}
