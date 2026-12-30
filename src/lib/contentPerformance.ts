import { minimumSample } from "./comparisonRules.ts";
import { intentTimeline } from "./highIntent.ts";
import type { DatabaseSync } from "node:sqlite";
import { audienceSql, type Audience, type OverviewRange } from "./engagementOverview.ts";
import { readReporting } from "../platform/extensions/reporting.ts";

export type ContentGroup = string;
const emptySignals = {
  eligibleViews: 0, highIntentSessions: 0, intentDirect: 0, intentAssisted: 0,
  onward: 0, evidenceOpened: 0, relatedOpened: 0, contactClicks: 0, cvClicks: 0,
  submissionSessions: 0, cvSessions: 0, cvDirect: 0, contactDirect: 0,
};
type PageSignals = typeof emptySignals;
type PageSummary = { group: ContentGroup; pageKey: string; contentType: string; contentId: string; title: string; sessions: number; engaged: number; deep: number; medianAttention: number | null; depth25: number; depth50: number; depth75: number; depth90: number; reachedEnd: number; exposurePercent: number | null; measuredSessions: number; outcomeMeasured: number; outcomesReached: number; returns: number; trackedSessions: number };
export type PerformanceItem = PageSummary & PageSignals & { intentContributionRate: number | null };
export type PerformanceGroup = { group: ContentGroup; itemCount: number; sessions: number; engaged: number; medianAttention: number | null; items: PerformanceItem[] };
export type ContentPerformanceData = { groups: PerformanceGroup[]; selectedGroup: ContentGroup | null; page: number; pageSize: number; total: number };

/** One row per session and page, after qualifying the entire journey. */
export function pageVisits(filter = "", extraColumns = "") {
  return `
    SELECT e.session_id, e.page_key, e.measurement_version, MIN(CASE WHEN e.event_type='page_view' THEN e.id END) AS viewed,
      MAX(e.id=first_intent) AS intent_here, MAX(e.id=first_cv) AS cv_here, MAX(e.id=first_enquiry) AS enquiry_here,
      SUM(e.event_type='action' AND e.content_type='case_study' AND e.detail='case_unlock') AS unlocks
      ${extraColumns}
    FROM events e LEFT JOIN qualified USING(session_id) JOIN outcomes USING(session_id)
    ${filter} GROUP BY e.session_id,e.page_key,e.measurement_version`;
}

/** Rank page-level engagement within each type, using the dashboard audience. */
export function readContentPerformance(db: DatabaseSync, range: OverviewRange, options: { now?: Date; audience?: Audience; group?: string; page?: number } = {}): ContentPerformanceData {
  const reporting = readReporting(db);
  const groups = ["case_study", "article", ...reporting.map((item) => item.contentType), "general"];
  const selectedGroup = groups.find((group) => group === options.group) ?? null;
  // Reporting types are validated identifiers before being interpolated here.
  const groupCase = `CASE WHEN p.content_type IN (${groups.filter((group) => group !== "general").map((group) => `'${group}'`).join(",")}) THEN p.content_type ELSE 'general' END`;
  const now = options.now ?? new Date();
  const timeline = intentTimeline(range, options.audience ?? "combined", now);
  const timeClause = " AND s.started_at <= datetime(?) AND (? IS NULL OR s.started_at >= datetime(?))";
  const params = timeline.windowParams;
  const base = `SELECT p.session_id, p.page_key, p.title, p.content_type, p.content_id, p.active_seconds, p.max_depth, p.engagement_level, p.last_seen_at, p.id, s.measurement_version, ${groupCase} AS content_group
    FROM engagement_pages p JOIN engagement_sessions s ON s.session_id=p.session_id
    WHERE s.actor_class ${audienceSql(options.audience)}${timeClause}`;
  const summaries = db.prepare(`WITH base AS (${base}), ranked AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY content_group ORDER BY active_seconds) AS attention_rank,
      COUNT(*) OVER (PARTITION BY content_group) AS attention_count FROM base
    ) SELECT content_group AS contentGroup, COUNT(DISTINCT page_key) AS itemCount,
      COUNT(DISTINCT session_id) AS sessions,
      COUNT(DISTINCT CASE WHEN engagement_level IN ('engaged','deep') THEN session_id END) AS engaged,
      ROUND(AVG(CASE WHEN attention_rank IN (CAST((attention_count+1)/2 AS INTEGER), CAST((attention_count+2)/2 AS INTEGER)) THEN active_seconds END)) AS medianAttention
    FROM ranked GROUP BY content_group`).all(...params) as Array<{ contentGroup: ContentGroup; itemCount: number; sessions: number; engaged: number; medianAttention: number | null }>;

  const selectedSummary = summaries.find((summary) => summary.contentGroup === selectedGroup);
  const total = selectedSummary?.itemCount ?? 0;
  const pageSize = 10;
  const requestedPage = Math.max(1, Math.min(1_000_000, Math.floor(options.page || 1)));
  const page = selectedGroup ? Math.min(requestedPage, Math.max(1, Math.ceil(total / pageSize))) : 1;
  const first = selectedGroup ? (page - 1) * pageSize + 1 : 1;
  const last = selectedGroup ? page * pageSize : 3;
  const groupFilter = selectedGroup ? "AND content_group = ?" : "";
  const items = db.prepare(`WITH base AS (${base}), exposure AS (
      SELECT session_id, page_key, MAX(CASE WHEN event_type='exposure_ready' THEN value ELSE 0 END) AS eligible,
        MAX(CASE WHEN event_type='exposure_ready' AND detail='v2_outcomes' THEN 1 ELSE 0 END) AS outcomeMeasured,
        COUNT(DISTINCT CASE WHEN event_type='exposure_attended' THEN detail END) AS attended,
        MAX(CASE WHEN event_type='exposure_seen' AND detail='outcomes' THEN 1 ELSE 0 END) AS outcomesReached,
        MAX(CASE WHEN event_type='exposure_return' THEN 1 ELSE 0 END) AS returned
      FROM engagement_events WHERE event_type IN ('exposure_ready','exposure_attended','exposure_seen','exposure_return') GROUP BY session_id, page_key
    ), ranked_attention AS (
      SELECT base.*, COALESCE(exposure.eligible, 0) AS eligible, COALESCE(exposure.attended, 0) AS attended,
      COALESCE(exposure.outcomeMeasured, 0) AS outcomeMeasured, COALESCE(exposure.outcomesReached, 0) AS outcomesReached, COALESCE(exposure.returned, 0) AS returned,
      ROW_NUMBER() OVER (PARTITION BY base.content_group, base.page_key ORDER BY base.active_seconds) AS attention_rank,
      COUNT(*) OVER (PARTITION BY base.content_group, base.page_key) AS attention_count,
      ROW_NUMBER() OVER (PARTITION BY base.content_group, base.page_key ORDER BY base.last_seen_at DESC, base.id DESC) AS newest_rank FROM base LEFT JOIN exposure ON exposure.session_id=base.session_id AND exposure.page_key=base.page_key
    ), aggregated AS (
      SELECT content_group AS contentGroup, page_key AS pageKey, MAX(content_type) AS contentType, MAX(content_id) AS contentId,
        MAX(CASE WHEN newest_rank=1 THEN title END) AS title, COUNT(DISTINCT session_id) AS sessions,
        COUNT(DISTINCT CASE WHEN engagement_level IN ('engaged','deep') THEN session_id END) AS engaged,
        COUNT(DISTINCT CASE WHEN engagement_level='deep' THEN session_id END) AS deep,
        ROUND(AVG(CASE WHEN attention_rank IN (CAST((attention_count+1)/2 AS INTEGER), CAST((attention_count+2)/2 AS INTEGER)) THEN active_seconds END)) AS medianAttention,
        SUM(CASE WHEN max_depth >= 25 THEN 1 ELSE 0 END) AS depth25, SUM(CASE WHEN max_depth >= 50 THEN 1 ELSE 0 END) AS depth50,
        SUM(CASE WHEN max_depth >= 75 THEN 1 ELSE 0 END) AS depth75, SUM(CASE WHEN max_depth >= 90 THEN 1 ELSE 0 END) AS depth90,
        SUM(CASE WHEN max_depth >= 100 THEN 1 ELSE 0 END) AS reachedEnd,
        COUNT(DISTINCT CASE WHEN eligible > 0 THEN session_id END) AS measuredSessions,
        ROUND(AVG(CASE WHEN eligible > 0 THEN 100.0 * MIN(attended, eligible) / eligible END)) AS exposurePercent,
        SUM(CASE WHEN outcomeMeasured > 0 THEN 1 ELSE 0 END) AS outcomeMeasured, SUM(CASE WHEN outcomesReached > 0 THEN 1 ELSE 0 END) AS outcomesReached,
        SUM(CASE WHEN returned > 0 THEN 1 ELSE 0 END) AS returns,
        COUNT(DISTINCT CASE WHEN measurement_version >= 2 THEN session_id END) AS trackedSessions
      FROM ranked_attention GROUP BY content_group, page_key
    ), numbered AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY contentGroup ORDER BY engaged DESC, sessions DESC, pageKey ASC) AS item_rank FROM aggregated
    ) SELECT * FROM numbered WHERE item_rank BETWEEN ? AND ? ${groupFilter.replace("content_group", "contentGroup")} ORDER BY contentGroup, item_rank`).all(...params, first, last, ...(selectedGroup ? [selectedGroup] : [])) as Array<Omit<PageSummary, "group"> & { contentGroup: ContentGroup }>;

  const pageKeys = items.map((item) => item.pageKey);
  const actionDetails = [...new Set(reporting.map((item) => item.actionDetail))];
  // Restrict the displayed pages only after computing milestones across the whole journey.
  const signals = pageKeys.length ? db.prepare(`${timeline.sql}, visits AS (
    ${pageVisits("WHERE e.page_key IN (" + pageKeys.map(() => "?").join(",") + ")", `,
      MAX(e.event_type='action' AND e.detail IN (${actionDetails.length ? actionDetails.map(() => "?").join(",") : "NULL"})) AS evidence,
      MAX(e.event_type='action' AND e.detail='related_open') AS related,
      MAX(e.event_type='action' AND e.detail='contact_cta') AS contact_click_here,
      MAX(e.event_type='action' AND e.detail='cv_download') AS cv_click`)}
  )
  SELECT page_key AS pageKey,
    COUNT(CASE WHEN viewed IS NOT NULL THEN first_intent END) AS highIntentSessions,
    COUNT(CASE WHEN measurement_version>=2 THEN viewed END) AS eligibleViews,
    COUNT(CASE WHEN viewed<first_intent AND intent_here THEN 1 END) AS intentDirect,
    COUNT(CASE WHEN viewed<first_intent AND NOT intent_here THEN 1 END) AS intentAssisted,
    COUNT(CASE WHEN enquiry_here THEN 1 END) AS contactDirect,
    COUNT(CASE WHEN viewed<first_enquiry AND NOT enquiry_here THEN 1 END) AS submissionSessions,
    COUNT(CASE WHEN cv_here THEN 1 END) AS cvDirect,
    COUNT(CASE WHEN viewed<first_cv AND NOT cv_here THEN 1 END) AS cvSessions,
    COUNT(CASE WHEN evidence THEN 1 END) AS evidenceOpened,
    COUNT(CASE WHEN related THEN 1 END) AS relatedOpened,
    COUNT(CASE WHEN contact_click_here THEN 1 END) AS contactClicks,
    COUNT(CASE WHEN cv_click THEN 1 END) AS cvClicks,
    COUNT(CASE WHEN EXISTS (SELECT 1 FROM engagement_events later WHERE later.session_id=v.session_id
      AND later.event_type='page_view' AND later.id>v.viewed AND later.page_key<>v.page_key AND later.created_at<=datetime(?))
      THEN 1 END) AS onward
  FROM visits v LEFT JOIN qualified USING(session_id) JOIN outcomes USING(session_id)
  GROUP BY page_key`).all(...timeline.params, ...actionDetails, ...pageKeys, now.toISOString()) as Array<PageSignals & {pageKey: string}> : [];
  const byKey = new Map(signals.map(signal => [signal.pageKey, signal]));
  const resultGroups = groups.flatMap((group) => {
    const summary = summaries.find((entry) => entry.contentGroup === group);
    if (!summary || (selectedGroup && group !== selectedGroup)) return [];
    return [{ group, itemCount: summary.itemCount, sessions: summary.sessions, engaged: summary.engaged, medianAttention: summary.medianAttention,
      items: items.filter((item) => item.contentGroup === group).map(({ contentGroup, ...item }) => {
        const signal = byKey.get(item.pageKey) ?? emptySignals;
        const contributions = signal.intentDirect + signal.intentAssisted;
        return { ...item, group: contentGroup, ...signal,
          intentContributionRate: signal.eligibleViews >= minimumSample ? contributions / signal.eligibleViews : null };
      }) }];
  });
  return { groups: resultGroups, selectedGroup, page, pageSize, total };
}
