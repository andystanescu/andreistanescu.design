import type { DatabaseSync } from "node:sqlite";
import { comparisonPeriods } from "./comparisonRules.ts";
import { comparisonCoverage, type Audience, type OverviewRange } from "./engagementOverview.ts";
import { highIntentRules, intentTimeline } from "./highIntent.ts";

/** Use one session cohort, coverage check and event cutoff across insight rules. */
export function inspectInsightWindow(db: DatabaseSync, range: OverviewRange, audience: Audience, now: Date) {
  const { current, previous } = comparisonPeriods(range, now);
  if (!previous || current.start === null) return { reason: "all_time" } as const;
  if (audience === "uncertain") return { reason: "uncertain_only" } as const;
  const timeline = intentTimeline(range, audience, now, undefined, previous.start);
  const boundary = new Date(current.start).toISOString();
  const counts = db.prepare(`${timeline.sql}
    SELECT COUNT(CASE WHEN started_at>=datetime(?) THEN 1 END) AS recent,
      COUNT(CASE WHEN started_at<datetime(?) THEN 1 END) AS prior, MIN(a.measurement_version) AS version
    FROM selected a JOIN engagement_sessions USING(session_id)`).get(...timeline.params, boundary, boundary) as
    { recent: number; prior: number; version: number | null };
  const coverage = comparisonCoverage(db, {current,previous}, audience, counts.recent, counts.prior);
  const reason = !coverage.trackingStart ? "no_tracking" : coverage.comparisonReason ??
    (counts.version !== highIntentRules.version ? "measurement_change" : null);
  if (reason) return { reason, recent: counts.recent, prior: counts.prior, gaps: coverage.unverifiedDays } as const;

  return {
    reason: null, timeline, boundary, currentStart: current.start, previousStart: previous.start,
    context: { ...coverage, range, audience, metricCovered: true },
  };
}

export function insightWindow(db: DatabaseSync, range: OverviewRange, audience: Audience, now: Date) {
  const result = inspectInsightWindow(db, range, audience, now);
  return result.reason === null ? result : null;
}

export type InsightWindow = NonNullable<ReturnType<typeof insightWindow>>;
