import type { DatabaseSync } from "node:sqlite";
import { comparisonPeriods, countChangePercent, dayMs, rateChangePoints } from "./comparisonRules.ts";
import { comparisonCoverage, type Audience, type OverviewRange } from "./engagementOverview.ts";
import { add, emptyCounts, fields, metrics, performanceRows, type Counts } from "./performanceMetrics.ts";

function changes(current: Counts, previous: Counts, available: boolean) {
  const countPercent = {} as Record<keyof Counts, number | null>;
  for (const key of fields) countPercent[key] = countChangePercent(available, current[key], previous[key]);
  function points(numerator: keyof Counts, denominator: keyof Counts) {
    return rateChangePoints(available,
      { numerator: current[numerator], denominator: current[denominator] },
      { numerator: previous[numerator], denominator: previous[denominator] });
  }
  return {
    countPercent,
    ratePoints: {
      engagementRate: points("engaged", "sessions"),
      highIntentRate: points("highIntent", "eligible"),
      conversionRate: points("converted", "eligible"),
      enquiryRateAfterIntent: points("convertedAfterIntent", "highIntent"),
    },
  };
}

type Coverage = ReturnType<typeof comparisonCoverage>;
type Periods = ReturnType<typeof comparisonPeriods>;
export type TrendWindow = ReturnType<typeof trendWindow>;

export function trendWindow(range: OverviewRange, now: Date) {
  const periods = comparisonPeriods(range, now);
  const days = periods.previous ? (periods.previous.end - periods.previous.start) / dayMs : 0;
  return { periods, days, start: periods.previous?.start ?? null };
}

export function trendAccumulator<T, M, D>({ periods, days }: { periods: Periods; days: number },
  empty: () => T, accumulate: (target: T, row: T) => void, summarise: (counts: T) => M,
  compare: (current: T, previous: T, available: boolean) => D) {
  const current = empty();
  const previous = empty();
  const buckets = new Map<number | string, T>();
  function record(bucket: number | string, row: T) {
    const counts = buckets.get(bucket) ?? empty();
    accumulate(counts, row);
    buckets.set(bucket, counts);
    accumulate(typeof bucket === "number" && bucket < days ? previous : current, row);
  }
  function report(coverage: Coverage) {
    // A missing bucket is not evidence of zero traffic. Preserve gaps for future charts.
    function point(bucket: number | string, timestamp: number) {
      const counts = buckets.get(bucket);
      return { start: new Date(timestamp).toISOString(), values: counts ? summarise(counts) : null };
    }
    function daily(offset: number, from: number) {
      return Array.from({ length: days }, (_, i) => point(offset + i, from + i * dayMs));
    }
    function monthly() {
      const result = [];
      if (coverage.trackingStart) {
        const date = new Date(coverage.trackingStart.slice(0, 7) + "-01T00:00:00Z");
        while (date.getTime() <= periods.current.end) {
          result.push(point(date.toISOString().slice(0, 7), date.getTime()));
          date.setUTCMonth(date.getUTCMonth() + 1);
        }
      }
      return result;
    }
    return {
      current: summarise(current),
      previous: periods.previous ? summarise(previous) : null,
      changes: periods.previous ? compare(current, previous, coverage.comparisonAvailable) : null,
      series: {
        interval: periods.previous ? "day" : "month",
        current: periods.current.start === null ? monthly() : daily(days, periods.current.start),
        previous: periods.previous ? daily(0, periods.previous.start) : null,
      },
    };
  }
  return { current, previous, record, report };
}

export function sessionTrend(window: TrendWindow) {
  return trendAccumulator(window, emptyCounts, add, metrics, changes);
}

/** A session and all its actions belong to the interval in which it started. */
export function readPerformanceTrends(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const window = trendWindow(range, now);
  const totals = sessionTrend(window);
  for (const row of performanceRows(db, range, audience, now, window)) totals.record(row.bucket, row);
  const coverage = comparisonCoverage(db, window.periods, audience, totals.current.sessions, totals.previous.sessions);
  return { ...coverage, periods: window.periods, ...totals.report(coverage) };
}
