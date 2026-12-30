import type { OverviewRange } from "./engagementOverview.ts";

export const minimumSample = 20;
export const dayMs = 86_400_000;

export function comparisonPeriods(range: OverviewRange, now: Date) {
  // SQLite tracking timestamps have second precision. The shared boundary
  // belongs to the current period only.
  const end = Math.floor(now.getTime() / 1000) * 1000;
  const duration = range === "all" ? null : Number(range.slice(0, -1)) * dayMs;
  return {
    current: { start: duration === null ? null : end - duration, end },
    previous: duration === null ? null : { start: end - 2 * duration, end: end - duration },
  };
}

type Evidence = {
  currentSessions: number;
  previousSessions: number;
  trackingStart: number | null;
  previousStart: number | null;
  consistentRules: boolean;
  unverifiedDays: number;
};

export function comparisonBlocker(evidence: Evidence) {
  if (evidence.previousStart === null) return "all_time";
  if (evidence.trackingStart === null || !Number.isFinite(evidence.trackingStart) ||
      evidence.trackingStart > evidence.previousStart) return "insufficient_history";
  if (evidence.currentSessions < minimumSample || evidence.previousSessions < minimumSample) return "small_sample";
  if (!evidence.consistentRules) return "measurement_change";
  if (evidence.unverifiedDays > 0) return "unverified_coverage";
  return null;
}

export function countChangePercent(available: boolean, current: number | null, previous: number | null) {
  if (!available || current === null || previous === null || current < minimumSample || previous < minimumSample) return null;
  return ((current - previous) / previous) * 100;
}

type RateSample = { numerator: number; denominator: number };

export function rateChangePoints(available: boolean, current: RateSample, previous: RateSample) {
  if (!available || [current, previous].some(({ numerator, denominator }) =>
    denominator < minimumSample || numerator < 0 || numerator > denominator)) return null;
  return 100 * (current.numerator / current.denominator - previous.numerator / previous.denominator);
}
