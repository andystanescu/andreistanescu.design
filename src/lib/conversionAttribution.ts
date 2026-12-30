import type { DatabaseSync } from "node:sqlite";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { createConversionFunnel, conversionRate } from "./conversionFunnel.ts";
import { createConversionTiming } from "./conversionTiming.ts";
import { sessionIdleMinutes } from "./sessionTiming.ts";
import { intentTimeline, signalNames } from "./highIntent.ts";
import { pageEngagement, passiveActions } from "./pageEngagement.ts";
import { readEngagementRules } from "../platform/extensions/engagementRules.ts";

type Reason = keyof typeof signalNames;
type Row = {
  session_id: string;
  measurement_version: number;
  complete: number;
  before_intent: number;
  first_enquiry: number | null;
  first_signal: Reason | null;
  last_signal: Reason | null;
  cv: number;
  contact: number;
  unlock: number;
  work: number;
  elapsed_seconds: number | null;
  attention_seconds: number;
  page_views: number;
  distinct_pages: number;
  page_key: string;
  content_type: string | null;
  active_seconds: number;
  max_depth: number;
  chapter_count: number;
  interaction_count: number;
};

function cohort() {
  return { sessions: 0, converted: 0 };
}

function record(group: ReturnType<typeof cohort>, converted: boolean) {
  group.sessions++;
  if (converted) group.converted++;
}

function summary<T extends ReturnType<typeof cohort>>(group: T) {
  return { ...group, conversionRate: conversionRate(group.converted, group.sessions) };
}

/** Same-tab attribution through the first accepted form. Includes ongoing sessions like Professional interest. */
export function readConversionAttribution(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const { sql, params } = intentTimeline(range, audience, now);
  const rules = readEngagementRules(db);
  const cutoff = new Date(now.getTime() - sessionIdleMinutes * 60_000).toISOString();
  // Each page needs totals through the enquiry and a separate snapshot strictly
  // before first intent. The final stored page level cannot establish that order.
  const rows = db.prepare(`${sql}, prior_pages AS (
    SELECT e.session_id, e.page_key, e.content_type, snapshot.before_intent,
      SUM(CASE WHEN e.event_type='attention' THEN e.value ELSE 0 END) AS active_seconds,
      MAX(CASE WHEN e.event_type='depth' THEN e.value ELSE 0 END) AS max_depth,
      COUNT(DISTINCT CASE WHEN e.event_type='chapter_view' THEN e.detail END) AS chapter_count,
      SUM(CASE WHEN e.event_type='interaction' OR
        (e.event_type='action' AND e.detail NOT IN (${passiveActions.map(() => "?").join(",")}))
        THEN 1 ELSE 0 END) AS interaction_count
    FROM selected a JOIN engagement_events e USING(session_id)
    LEFT JOIN outcomes o USING(session_id)
    LEFT JOIN qualified q USING(session_id)
    CROSS JOIN (SELECT 0 AS before_intent UNION ALL SELECT 1) snapshot
    WHERE a.measurement_version >= 2 AND e.created_at<=datetime(?)
      AND (o.first_enquiry IS NULL OR e.id<o.first_enquiry)
      AND (snapshot.before_intent=0 OR e.id<q.first_intent)
      AND e.event_type IN ('attention','depth','chapter_view','interaction','action')
      AND e.page_key <> '/contact' AND e.content_type <> 'contact'
    GROUP BY e.session_id, e.page_key, e.content_type, snapshot.before_intent
  ), prior_activity AS (
    SELECT session_id,
      SUM(CASE WHEN event_type='attention' THEN value ELSE 0 END) AS attention_seconds,
      COUNT(CASE WHEN event_type='page_view' THEN 1 END) AS page_views,
      COUNT(DISTINCT CASE WHEN event_type='page_view' THEN page_key END) AS distinct_pages
    FROM events WHERE id<enquiry GROUP BY session_id
  ), latest AS (
    SELECT session_id, MAX(id) AS last_id FROM triggers GROUP BY session_id
  )
  SELECT a.session_id, a.measurement_version, o.first_enquiry, s.last_seen_at<=datetime(?) AS complete, p.before_intent,
    f.reason AS first_signal, l.reason AS last_signal,
    q.served AS cv, q.considered AS contact, q.compared AS work, q.unlocked AS unlock,
    unixepoch(submission.created_at) - unixepoch(s.started_at) AS elapsed_seconds,
    COALESCE(activity.attention_seconds,0) AS attention_seconds,
    COALESCE(activity.page_views,0) AS page_views, COALESCE(activity.distinct_pages,0) AS distinct_pages,
    p.page_key, p.content_type, p.active_seconds, p.max_depth, p.chapter_count, p.interaction_count
  FROM selected a JOIN engagement_sessions s USING(session_id) LEFT JOIN outcomes o USING(session_id)
  LEFT JOIN qualified q USING(session_id)
  LEFT JOIN latest USING(session_id)
  LEFT JOIN prior_activity activity USING(session_id)
  LEFT JOIN engagement_events submission ON submission.id=o.first_enquiry
  LEFT JOIN triggers f ON f.session_id=a.session_id AND f.id=q.first_intent
  LEFT JOIN triggers l ON l.session_id=a.session_id AND l.id=latest.last_id
  LEFT JOIN prior_pages p ON p.session_id=a.session_id
  ORDER BY a.session_id`).iterate(...params, ...passiveActions, now.toISOString(), cutoff) as IterableIterator<Row>;

  const overall = cohort();
  const withIntent = cohort();
  const withoutIntent = cohort();
  const timing = createConversionTiming();
  const engagedPages = new Set<string>();
  const reasons = Object.keys(signalNames) as Reason[];
  const signals = new Map(reasons.map(key => [key, { signal: signalNames[key], ...cohort(), first: 0, last: 0 }]));
  let excluded = 0;
  const funnel = createConversionFunnel();
  let current: { row: Row; intent: boolean; converted: boolean; complete: boolean; engaged: boolean; engagedBeforeIntent: boolean } | undefined;
  function finishSession() {
    if (!current) return;
    funnel.record(current);
    if (current.converted) {
      const { row } = current;
      timing.record(current.intent, {
        elapsedSeconds: row.elapsed_seconds !== null && row.elapsed_seconds >= 0 ? row.elapsed_seconds : null,
        activeSeconds: row.attention_seconds,
        pageViews: row.page_views,
        distinctPages: row.distinct_pages,
      }, engagedPages);
    }
    engagedPages.clear();
  }
  for (const row of rows) {
    if (row.measurement_version < 2) { excluded++; continue; }
    if (current?.row.session_id !== row.session_id) {
      finishSession();
      const converted = row.first_enquiry !== null;
      current = { row, intent: !!row.first_signal, converted, complete: !!row.complete,
        engaged: false, engagedBeforeIntent: false };
      record(overall, converted);
      record(row.first_signal ? withIntent : withoutIntent, converted);
      for (const [key, group] of signals) {
        if (!row[key]) continue;
        record(group, converted);
        if (converted && key === row.first_signal) group.first++;
        if (converted && key === row.last_signal) group.last++;
      }
    }
    if (!row.content_type) continue;
    if (row.before_intent ? current.engagedBeforeIntent : current.engaged && !current.converted) continue;
    const level = pageEngagement({ ...row, content_type: row.content_type }, row.measurement_version, false, false, rules);
    if (level === "engaged" || level === "deep") {
      current.engaged = true;
      if (row.before_intent) current.engagedBeforeIntent = true;
      else if (current.converted) engagedPages.add(row.page_key);
    }
  }
  finishSession();
  const timeToConversion = timing.result();
  return {
    timeToConversion,
    funnel: funnel.result(),
    excluded, overall: summary(overall), withIntent: summary(withIntent), withoutIntent: summary(withoutIntent),
    paths: {
      direct: timeToConversion.direct.sessions,
      contentOnly: timeToConversion.contentOnly.sessions,
      intentOnly: timeToConversion.intentOnly.sessions,
      contentAndIntent: timeToConversion.contentAndIntent.sessions,
    },
    signals: Array.from(signals.values(), summary),
  };
}
