import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension } from "../platform/extensions/contract";
import type { readAcquisitionPerformance } from "./acquisitionPerformance.ts";
import { acquisitionOpportunities } from "./acquisitionOpportunities.ts";
import { contentOpportunities } from "./contentOpportunities.ts";
import { conversionOpportunities } from "./conversionOpportunities.ts";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { inspectInsightWindow } from "./insightWindow.ts";

type Finding = ReturnType<typeof contentOpportunities>[number]
  | ReturnType<typeof conversionOpportunities>[number]
  | ReturnType<typeof acquisitionOpportunities>[number];

const priority = {
  intentDropOff: 0, contactDropOff: 0, enquiryContribution: 1,
  weakEngagement: 2, underexposedContent: 2, valuableSource: 3,
};

export function prioritiseInsights(findings: Finding[]) {
  return findings.map(item => ({
    ...item, key: item.rule + ":" + ("path" in item ? item.path : "source" in item ? item.source : ""),
  })).sort((a,b) => priority[a.rule] - priority[b.rule]
    || Math.abs(b.differencePoints) - Math.abs(a.differencePoints)
    || b.evidence.subject.sessions - a.evidence.subject.sessions
    || a.key.localeCompare(b.key));
}

export function readActionableInsights(db: DatabaseSync, extensions: readonly PlatformExtension[],
  range: OverviewRange, audience: Audience, now: Date, acquisition: ReturnType<typeof readAcquisitionPerformance>) {
  const window = inspectInsightWindow(db, range, audience, now);
  if (window.reason !== null) return { findings: [], status: window };
  const findings = prioritiseInsights([
    ...conversionOpportunities(db, now, window),
    ...contentOpportunities(db, extensions, window),
    ...acquisitionOpportunities(acquisition, window),
  ]);
  return { findings, status: null };
}
