import { minimumSample, type comparisonBlocker } from "./comparisonRules.ts";
import type { Audience, OverviewRange } from "./engagementOverview.ts";

type ComparisonReason = ReturnType<typeof comparisonBlocker>;
export type InsightContext = {
  range: OverviewRange;
  audience: Audience;
  comparisonAvailable: boolean;
  comparisonReason: ComparisonReason;
  metricCovered: boolean;
};

type Sample = { successes: number; sessions: number };
type Pair = { subject: Sample; reference: Sample };
type PeerEvidence = { peers: number; medianPeerSessions: number };
type GapRule = { minimumPoints: number; minimumEvents: number; direction: "higher" | "lower" };

// Policy thresholds, independent of how each panel presents a rate.
export const insightRules = {
  minimumSessions: minimumSample,
  minimumReference: 2 * minimumSample,
  minimumPeers: 2,
  highReach: 1.5,
  lowReach: 0.5,
  maximumSourceShare: 0.2,
  rules: {
    weakEngagement: { minimumPoints: 10, minimumEvents: 5, direction: "lower" },
    underexposedContent: { minimumPoints: 10, minimumEvents: 5, direction: "higher" },
    enquiryContribution: { minimumPoints: 5, minimumEvents: 5, direction: "higher" },
    intentDropOff: { minimumPoints: 10, minimumEvents: 5, direction: "higher" },
    contactDropOff: { minimumPoints: 10, minimumEvents: 5, direction: "higher" },
    valuableSource: { minimumPoints: 10, minimumEvents: 5, direction: "higher" },
  },
} as const satisfies { rules: Record<string, GapRule> } & Record<string, unknown>;

type Rule = keyof typeof insightRules.rules;
export type InsightEvidence = Pair & (
  | ({ rule: "weakEngagement" | "underexposedContent" } & PeerEvidence)
  | { rule: "enquiryContribution"; peers: number; previous: Pair & { peers: number } }
  | { rule: "intentDropOff" | "contactDropOff"; completedOnly: boolean }
  | { rule: "valuableSource"; knownSource: boolean }
);

function valid(sample: Sample) {
  return Number.isSafeInteger(sample.sessions) && sample.sessions >= 0 &&
    Number.isSafeInteger(sample.successes) && sample.successes >= 0 && sample.successes <= sample.sessions;
}

// Wilson bounds remain finite for zero successes and for 100% rates.
// Separation is a conservative screening rule, not a causal or significance claim.
function bounds({ successes, sessions }: Sample) {
  const z = 1.96;
  const rate = successes / sessions;
  const scale = 1 + z ** 2 / sessions;
  const centre = rate + z ** 2 / (2 * sessions);
  const radius = z * Math.sqrt((rate * (1 - rate) + z ** 2 / (4 * sessions)) / sessions);
  return { low: (centre - radius) / scale, high: (centre + radius) / scale };
}

function checkPair(rule: Rule, { subject, reference }: Pair) {
  if (!valid(subject) || !valid(reference)) return "invalid_sample";
  const temporal = rule === "intentDropOff" || rule === "contactDropOff";
  if (subject.sessions < insightRules.minimumSessions || reference.sessions < (temporal ? insightRules.minimumSessions : insightRules.minimumReference))
    return "small_sample";
  const policy = insightRules.rules[rule];
  const [higher, lower] = policy.direction === "higher" ? [subject, reference] : [reference, subject];
  if (higher.successes < policy.minimumEvents || lower.sessions - lower.successes < policy.minimumEvents)
    return "too_few_events";
  const difference = higher.successes * lower.sessions - lower.successes * higher.sessions;
  if (100 * difference < policy.minimumPoints * higher.sessions * lower.sessions) return "small_difference";
  if (bounds(higher).low <= bounds(lower).high) return "overlapping_intervals";
  return null;
}

/** Use only session counts from the same audience and report time.
 * For drop-off the reference is the preceding period. Otherwise exclude the
 * subject from the same-period reference. See docs/high-intent-sessions.md.
 */
export function evaluateInsight<T extends InsightEvidence>(context: InsightContext, evidence: T) {
  const blocked = blocker(context, evidence);
  if (blocked) return { eligible: false, reason: blocked } as const;
  const { subject, reference, rule } = evidence;
  const subjectRate = subject.successes / subject.sessions;
  const referenceRate = reference.successes / reference.sessions;
  return { eligible: true, rule, subjectRate, referenceRate,
    differencePoints: 100 * (subjectRate - referenceRate), evidence } as const;
}

function blocker(context: InsightContext, evidence: InsightEvidence) {
  if (context.range === "all") return "all_time";
  if (context.audience === "uncertain") return "uncertain_only";
  if (context.comparisonReason) return context.comparisonReason;
  if (!context.comparisonAvailable || !context.metricCovered) return "unverified_coverage";
  const { rule, subject, reference } = evidence;
  const reason = checkPair(rule, evidence);
  if (reason) return reason;
  if ("peers" in evidence && (!Number.isSafeInteger(evidence.peers) || evidence.peers < insightRules.minimumPeers))
    return "too_few_peers";
  switch (rule) {
    case "weakEngagement":
    case "underexposedContent": {
      const median = evidence.medianPeerSessions;
      if (!Number.isFinite(median) || median <= 0) return "invalid_sample";
      const reach = subject.sessions / median;
      if (rule === "weakEngagement" ? reach < insightRules.highReach : reach > insightRules.lowReach)
        return "ordinary_reach";
      break;
    }
    case "enquiryContribution":
      if (!evidence.previous || !Number.isSafeInteger(evidence.previous.peers) ||
          evidence.previous.peers < insightRules.minimumPeers || checkPair(rule, evidence.previous)) return "not_repeated";
      break;
    case "valuableSource":
      if (!evidence.knownSource) return "unknown_source";
      if (subject.sessions / (subject.sessions + reference.sessions) > insightRules.maximumSourceShare)
        return "large_source";
      break;
    case "intentDropOff":
    case "contactDropOff":
      if (!evidence.completedOnly) return "active_sessions_in_sample";
      break;
  }
  return null;
}
