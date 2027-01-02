import { minimumSample } from "./comparisonRules.ts";
import type { InsightContext } from "./insightRules.ts";

// Initial reporting policy only. Never used to qualify a session.
export const validationRules = {
  rateSessions: minimumSample,
  signalSessions: minimumSample,
  referenceSessions: 2 * minimumSample,
  totalEnquiries: 10,
  minimumGapPoints: 2,
  wilsonZ: 1.959963984540054,
} as const;

type Sample = { sessions: number; enquiries: number };
type Period = { signal: Sample; reference: Sample };
type Scope = InsightContext & { completedOnly: boolean };

function valid({ sessions, enquiries }: Sample) {
  return Number.isSafeInteger(sessions) && Number.isSafeInteger(enquiries) &&
    enquiries >= 0 && enquiries <= sessions;
}

export function validationRate(sample: Sample) {
  return valid(sample) && sample.sessions >= validationRules.rateSessions
    ? sample.enquiries / sample.sessions : null;
}

// Wilson score bounds remain informative even at zero or 100% conversion.
function bounds(n: number, rate: number) {
  const z = validationRules.wilsonZ;
  const centre = rate + z * z / (2 * n);
  const radius = z * Math.sqrt((rate * (1 - rate) + z * z / (4 * n)) / n);
  const scale = 1 + z * z / n;
  return { low: (centre - radius) / scale, high: (centre + radius) / scale };
}

function assessPeriod({ signal, reference }: Period) {
  if (!valid(signal) || !valid(reference)) return "invalid_sample";
  if (signal.sessions < validationRules.signalSessions || reference.sessions < validationRules.referenceSessions)
    return "small_sample";
  if (signal.enquiries + reference.enquiries < validationRules.totalEnquiries) return "few_enquiries";
  const a = signal.enquiries / signal.sessions;
  const b = reference.enquiries / reference.sessions;
  if (Math.abs(a - b) * 100 + 1e-12 < validationRules.minimumGapPoints) return "small_difference";
  const left = bounds(signal.sessions, a);
  const right = bounds(reference.sessions, b);
  if (left.low > right.high) return "higher";
  if (left.high < right.low) return "lower";
  return "overlapping_intervals";
}

/** Call once per signal and audience, using disjoint groups in each period. */
export function validateIntentEvidence(scope: Scope, current: Period, previous: Period | null) {
  if (scope.range === "all") return "all_time";
  if (scope.audience === "uncertain") return "uncertain_only";
  if (!scope.completedOnly) return "active_sessions_in_sample";
  if (scope.comparisonReason) return scope.comparisonReason;
  if (!scope.comparisonAvailable || !scope.metricCovered) return "unverified_coverage";
  const result = assessPeriod(current);
  if (result !== "higher" && result !== "lower") return result;
  if (!previous || assessPeriod(previous) !== result) return "not_repeated";
  return result;
}
