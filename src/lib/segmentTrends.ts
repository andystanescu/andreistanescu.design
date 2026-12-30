import type { DatabaseSync } from "node:sqlite";
import { readReporting } from "../platform/extensions/reporting.ts";
import { acquisitionChannel, normalizeJourneySource } from "./acquisition.ts";
import { countChangePercent, minimumSample, rateChangePoints } from "./comparisonRules.ts";
import { pageVisits } from "./contentPerformance.ts";
import { conversionRate } from "./conversionFunnel.ts";
import { comparisonCoverage, type Audience, type OverviewRange } from "./engagementOverview.ts";
import { intentTimeline } from "./highIntent.ts";
import { performanceRows, timeBucket } from "./performanceMetrics.ts";
import { sessionTrend, trendAccumulator, trendWindow, type TrendWindow } from "./performanceTrends.ts";

function pageCounts() {
  return {
    sessions: 0, engaged: 0, deep: 0, eligibleViews: 0,
    intentDirect: 0, intentAssisted: 0, contactDirect: 0, submissionSessions: 0,
    cvDirect: 0, cvSessions: 0, caseUnlocks: 0, caseUnlockSessions: 0,
  };
}
type PageCounts = ReturnType<typeof pageCounts>;
const pageFields = Object.keys(pageCounts()) as (keyof PageCounts)[];
function pageSamples(c: PageCounts) {
  return {
    engagementRate: { numerator: c.engaged, denominator: c.sessions },
    intentContributionRate: { numerator: c.intentDirect + c.intentAssisted, denominator: c.eligibleViews },
    conversionRate: { numerator: c.contactDirect + c.submissionSessions, denominator: c.eligibleViews },
    cvContributionRate: { numerator: c.cvDirect + c.cvSessions, denominator: c.eligibleViews },
  };
}

function pageTrend(window: TrendWindow) {
  return trendAccumulator(window, pageCounts, (target, row) => {
    for (const field of pageFields) target[field] += row[field];
  }, counts => {
    const rates = pageSamples(counts);
    return { ...counts, ...Object.fromEntries(Object.entries(rates).map(([key, sample]) =>
      [key, conversionRate(sample.numerator, sample.denominator)])) as Record<keyof typeof rates, number | null> };
  }, (current, previous, available) => {
    const countPercent = {} as Record<keyof PageCounts, number | null>;
    for (const key of pageFields) countPercent[key] = countChangePercent(available, current[key], previous[key]);
    const a = pageSamples(current), b = pageSamples(previous);
    const ratePoints = {} as Record<keyof typeof a, number | null>;
    for (const key of Object.keys(a) as (keyof typeof a)[]) ratePoints[key] = rateChangePoints(available, a[key], b[key]);
    return { countPercent, ratePoints };
  });
}

type PageRow = PageCounts & {
  bucket: number | string; pageKey: string; contentId: string | null; contentType: string; title: string | null;
};

function contentRows(db: DatabaseSync, range: OverviewRange, audience: Audience, now: Date, window: TrendWindow) {
  const types = ["article", "case_study", ...readReporting(db).map(item => item.contentType)];
  const timeline = intentTimeline(range, audience, now, undefined, window.start);
  const time = timeBucket(window);
  // engagement_pages is unique per session and page. Rank metadata across both
  // windows so a changed title never splits a page into two series.
  return db.prepare(`${timeline.sql}, visits AS (${pageVisits()}), pages AS (
    SELECT ${time.sql}, p.page_key, p.content_type, p.content_id, p.title, p.engagement_level,
      ROW_NUMBER() OVER (PARTITION BY p.content_type,p.page_key ORDER BY p.last_seen_at DESC,p.id DESC) AS newest,
      v.viewed, v.measurement_version, v.intent_here, v.enquiry_here, v.cv_here, v.unlocks,
      q.first_intent, o.first_enquiry, o.first_cv
    FROM selected a JOIN engagement_sessions s USING(session_id)
    JOIN engagement_pages p USING(session_id)
    LEFT JOIN visits v ON v.session_id=p.session_id AND v.page_key=p.page_key
    LEFT JOIN qualified q ON q.session_id=p.session_id
    LEFT JOIN outcomes o ON o.session_id=p.session_id
    WHERE p.content_type IN (${types.map(() => "?").join(",")})
  )
  SELECT bucket, page_key AS pageKey, content_type AS contentType,
    MAX(CASE WHEN newest=1 THEN title END) AS title,
    MAX(CASE WHEN newest=1 THEN content_id END) AS contentId,
    COUNT(*) AS sessions,
    SUM(engagement_level IN ('engaged','deep')) AS engaged,
    SUM(engagement_level='deep') AS deep,
    COUNT(CASE WHEN measurement_version>=2 THEN viewed END) AS eligibleViews,
    COUNT(CASE WHEN viewed<first_intent AND intent_here THEN 1 END) AS intentDirect,
    COUNT(CASE WHEN viewed<first_intent AND NOT intent_here THEN 1 END) AS intentAssisted,
    COUNT(CASE WHEN viewed<first_enquiry AND enquiry_here THEN 1 END) AS contactDirect,
    COUNT(CASE WHEN viewed<first_enquiry AND NOT enquiry_here THEN 1 END) AS submissionSessions,
    COUNT(CASE WHEN viewed<first_cv AND cv_here THEN 1 END) AS cvDirect,
    COUNT(CASE WHEN viewed<first_cv AND NOT cv_here THEN 1 END) AS cvSessions,
    COALESCE(SUM(unlocks),0) AS caseUnlocks,
    COUNT(CASE WHEN unlocks>0 THEN 1 END) AS caseUnlockSessions
  FROM pages GROUP BY content_type,page_key,bucket`).iterate(
    ...timeline.params, ...time.params, ...types) as IterableIterator<PageRow>;
}

function group<K,T>(map: Map<K,T>, key: K, create: () => T) {
  const existing = map.get(key);
  if (existing) return existing;
  const value = create();
  map.set(key, value);
  return value;
}

export function readSegmentTrends(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const window = trendWindow(range, now);
  const totals = sessionTrend(window);
  const channels = new Map<ReturnType<typeof acquisitionChannel>, typeof totals>();
  const sources = new Map<string, typeof totals>();
  const content = new Map<string, { pageKey: string; contentType: string; title: string; contentId: string;
    trend: ReturnType<typeof pageTrend> }>();
  for (const row of performanceRows(db, range, audience, now, window)) {
    const source = normalizeJourneySource(row.source);
    totals.record(row.bucket, row);
    group(sources, source, () => sessionTrend(window)).record(row.bucket, row);
    group(channels, acquisitionChannel(source), () => sessionTrend(window)).record(row.bucket, row);
  }
  for (const row of contentRows(db, range, audience, now, window)) {
    const { pageKey, contentType, title, contentId } = row;
    const page = group(content, contentType + ":" + pageKey, () => ({
      pageKey, contentType, title: "", contentId: "", trend: pageTrend(window),
    }));
    if (title != null) page.title = title;
    if (contentId != null) page.contentId = contentId;
    page.trend.record(row.bucket, row);
  }
  const coverage = comparisonCoverage(db, window.periods, audience, totals.current.sessions, totals.previous.sessions);
  function segmentCoverage(trend: { current: {sessions: number}; previous: {sessions: number} }) {
    const small = Math.min(trend.current.sessions, trend.previous.sessions) < minimumSample;
    const comparisonReason = coverage.comparisonReason ?? (small ? "small_sample" as const : null);
    return { ...coverage, comparisonReason, comparisonAvailable: comparisonReason === null };
  }
  return {
    ...coverage, periods: window.periods,
    totals: { ...coverage, periods: window.periods, ...totals.report(coverage) },
    channels: Array.from(channels, ([channel, trend]) => {
      const status = segmentCoverage(trend);
      return { channel, ...status, ...trend.report(status) };
    }).sort((a,b) => b.current.sessions - a.current.sessions || a.channel.localeCompare(b.channel)),
    sources: Array.from(sources, ([source, trend]) => {
      const status = segmentCoverage(trend);
      return { source, channel: acquisitionChannel(source), ...status, ...trend.report(status) };
    }).sort((a,b) => b.current.sessions - a.current.sessions || a.source.localeCompare(b.source)),
    content: Array.from(content.values(), ({trend, ...page}) => {
      const status = segmentCoverage(trend);
      return { ...page, ...status, ...trend.report(status) };
    }).sort((a,b) => b.current.engaged - a.current.engaged || b.current.sessions - a.current.sessions || a.pageKey.localeCompare(b.pageKey)),
  };
}
