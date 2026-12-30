import type { DatabaseSync } from "node:sqlite";
import { completionCutoff, dropOffJourneys } from "./dropOff.ts";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { evaluateInsight } from "./insightRules.ts";
import { insightWindow, type InsightWindow } from "./insightWindow.ts";

type Period = {
  prior: number;
  intentComplete: number;
  intentMissing: number;
  contactComplete: number;
  contactMissing: number;
  overlap: number;
};

/** Compare completed session groups independently. Neither group is a funnel prerequisite. */
export function readConversionOpportunities(db: DatabaseSync, range: OverviewRange,
  audience: Audience = "combined", now = new Date()) {
  const window = insightWindow(db, range, audience, now);
  return window ? conversionOpportunities(db, now, window) : [];
}

export function conversionOpportunities(db: DatabaseSync, now: Date, window: InsightWindow) {
  const { context, timeline, boundary } = window;
  const rows = db.prepare(`${dropOffJourneys(timeline.sql, true)}
    SELECT prior,
      COUNT(CASE WHEN interested THEN 1 END) AS intentComplete,
      COUNT(CASE WHEN interested AND missing THEN 1 END) AS intentMissing,
      COUNT(CASE WHEN reached_contact THEN 1 END) AS contactComplete,
      COUNT(CASE WHEN reached_contact AND missing THEN 1 END) AS contactMissing,
      COUNT(CASE WHEN interested AND reached_contact AND missing THEN 1 END) AS overlap
    FROM journeys WHERE complete GROUP BY prior`).all(
    ...timeline.params, boundary, completionCutoff(now)) as Period[];
  const current = rows.find(row => !row.prior);
  const previous = rows.find(row => row.prior);
  if (!current || !previous) return [];

  return (["intentDropOff", "contactDropOff"] as const).flatMap(rule => {
    // The generic rule engine calls the measured event a success. Here that
    // event is a completed session without an accepted enquiry.
    const sample = (row: Period) => rule === "intentDropOff"
      ? { sessions: row.intentComplete, successes: row.intentMissing }
      : { sessions: row.contactComplete, successes: row.contactMissing };
    const result = evaluateInsight(context, {
      rule, subject: sample(current), reference: sample(previous), completedOnly: true,
    });
    if (!result.eligible) return [];
    const period = (row: Period) => ({
      completed: sample(row).sessions, withoutEnquiry: sample(row).successes,
      highIntentAndContactWithoutEnquiry: row.overlap,
    });
    return [{ ...result, rule, current: period(current), previous: period(previous) }];
  });
}
