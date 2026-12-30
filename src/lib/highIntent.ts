import type { DatabaseSync } from "node:sqlite";
import { comparisonPeriods, minimumSample } from "./comparisonRules.ts";
import { audienceSql, type Audience, type OverviewRange } from "./engagementOverview.ts";

export const signalNames = { cv: "cv_served", contact: "contact_considered", work: "work_compared", unlock: "case_unlock" } as const;

export const highIntentRules = {
  version: 2,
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
  unlocked: number;
  converted: number;
  convertedAfterIntent: number;
};

/** Shared event order and first qualifying event for the overview and page attribution. */
export function intentTimeline(range: OverviewRange, audience: Audience, now: Date, sessionIds?: readonly string[],
  startTime = comparisonPeriods(range, now).current.start) {
  const start = startTime === null ? null : new Date(startTime).toISOString();
  const windowParams = [now.toISOString(), start, start];
  const sql = `
    WITH selected AS (
      SELECT session_id, measurement_version FROM engagement_sessions
      WHERE actor_class ${audienceSql(audience)} AND started_at <= datetime(?)
        AND (? IS NULL OR started_at >= datetime(?))
        ${sessionIds ? `AND session_id IN (${sessionIds.map(() => "?").join(",")})` : ""}
    ), events AS (
      SELECT s.measurement_version, e.session_id, e.id, e.page_key, e.content_type, e.event_type, e.detail, e.value,
        MIN(CASE WHEN e.event_type='action' AND e.detail='contact_submission' THEN e.id END)
          OVER (PARTITION BY e.session_id) AS enquiry,
        MIN(CASE WHEN e.event_type='action' AND e.detail='contact_cta' THEN e.id END)
          OVER (PARTITION BY e.session_id) AS contact_click
      FROM selected s JOIN engagement_events e USING(session_id)
      WHERE (e.event_type='page_view' OR (s.measurement_version >= 2 AND e.event_type IN ('attention','action')))
        AND e.created_at <= datetime(?)
    ), running AS (
      SELECT *,
        SUM(CASE WHEN event_type='attention' AND page_key='/contact' AND id>contact_click THEN value ELSE 0 END)
          OVER page_order AS contact_seconds,
        SUM(CASE WHEN event_type='attention' AND content_type='case_study' THEN value ELSE 0 END)
          OVER page_order AS study_seconds
      FROM events WHERE enquiry IS NULL OR id<enquiry
      WINDOW page_order AS (PARTITION BY session_id,page_key ORDER BY id ROWS UNBOUNDED PRECEDING)
    ), milestones AS (
      SELECT session_id,page_key,
        MIN(CASE WHEN contact_seconds>=? THEN id END) AS considered,
        MIN(CASE WHEN study_seconds>=? THEN id END) AS studied
      FROM running GROUP BY session_id,page_key
    ), studies AS (
      SELECT session_id, studied, ROW_NUMBER() OVER (PARTITION BY session_id ORDER BY studied) AS position
      FROM milestones WHERE studied IS NOT NULL
    ), triggers AS (
      SELECT session_id, id, 'cv' AS reason FROM running WHERE event_type='action' AND detail='cv_served'
      UNION ALL SELECT session_id, considered, 'contact' FROM milestones WHERE considered IS NOT NULL
      UNION ALL SELECT session_id, studied, 'work' FROM studies WHERE position=?
      UNION ALL SELECT session_id, id, 'unlock' FROM running
        WHERE event_type='action' AND detail='case_unlock' AND content_type='case_study'
    ), qualified AS (
      SELECT session_id, MIN(id) AS first_intent, MAX(reason='cv') AS served,
        MAX(reason='contact') AS considered, MAX(reason='work') AS compared, MAX(reason='unlock') AS unlocked
      FROM triggers GROUP BY session_id
    ), outcomes AS (
      SELECT session_id, MAX(enquiry) AS first_enquiry,
        MIN(CASE WHEN event_type='action' AND detail='cv_served' THEN id END) AS first_cv
      FROM events GROUP BY session_id
    )`;
  const params = [...windowParams, ...(sessionIds ?? []), now.toISOString(), highIntentRules.contactSeconds,
    highIntentRules.studySeconds, highIntentRules.distinctStudies];
  return { sql, params, windowParams };
}

export function readHighIntent(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const { sql, params } = intentTimeline(range, audience, now);
  const counts = db.prepare(`${sql}
    SELECT COUNT(*) AS sessions, COUNT(CASE WHEN measurement_version >= 2 THEN 1 END) AS eligible,
      COUNT(first_intent) AS highIntent,
      COUNT(CASE WHEN served THEN 1 END) AS cvServed,
      COUNT(CASE WHEN considered THEN 1 END) AS contactConsidered,
      COUNT(CASE WHEN compared THEN 1 END) AS workCompared,
      COUNT(CASE WHEN unlocked THEN 1 END) AS unlocked,
      COUNT(first_enquiry) AS converted,
      COUNT(CASE WHEN first_enquiry IS NOT NULL THEN first_intent END) AS convertedAfterIntent
    FROM selected LEFT JOIN qualified USING(session_id) LEFT JOIN outcomes USING(session_id)
  `).get(...params) as IntentCounts;
  return {
    ...counts,
    highIntentRate: counts.eligible >= minimumSample ? counts.highIntent / counts.eligible : null,
    enquiryRateAfterIntent: counts.highIntent >= minimumSample ? counts.convertedAfterIntent / counts.highIntent : null,
  };
}
