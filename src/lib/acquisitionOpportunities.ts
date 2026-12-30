import type { DatabaseSync } from "node:sqlite";
import { readAcquisitionPerformance } from "./acquisitionPerformance.ts";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { evaluateInsight } from "./insightRules.ts";
import { insightWindow, type InsightWindow } from "./insightWindow.ts";

/** Compare each normalised entry source with all other eligible sessions in
 * the same period. The preceding period is only used to verify coverage. */
export function readAcquisitionOpportunities(db: DatabaseSync, range: OverviewRange,
  audience: Audience = "combined", now = new Date()) {
  const window = insightWindow(db, range, audience, now);
  return window ? acquisitionOpportunities(readAcquisitionPerformance(db, range, audience, now), window) : [];
}

export function acquisitionOpportunities(report: ReturnType<typeof readAcquisitionPerformance>, window: InsightWindow) {

  const { totals, sources } = report;
  return sources.flatMap(({ source, channel, eligible, highIntent }) => {
    const result = evaluateInsight(window.context, {
      rule: "valuableSource",
      knownSource: channel !== "Unknown" && channel !== "Direct" && source !== "Campaign · Other",
      subject: { sessions: eligible, successes: highIntent },
      reference: { sessions: totals.eligible - eligible, successes: totals.highIntent - highIntent },
    });
    if (!result.eligible) return [];
    return [{
      ...result, source, channel,
      trafficShare: eligible / totals.eligible,
      highIntentShare: highIntent / totals.highIntent,
    }];
  }).sort((a, b) => b.differencePoints - a.differencePoints || a.source.localeCompare(b.source));
}
