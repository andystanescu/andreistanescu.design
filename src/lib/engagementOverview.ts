import type { DatabaseSync } from "node:sqlite";

import { comparisonBlocker, comparisonPeriods, dayMs, minimumSample } from "./comparisonRules.ts";

export type OverviewRange = "7d" | "30d" | "90d" | "all";
export type OverviewCounts = { sessions: number; engaged: number; deep: number; pageViews: number; enquiries: number };
export type EngagementOverview = { current: OverviewCounts; previous: OverviewCounts | null; trackingStart: string | null; comparisonAvailable: boolean; comparisonReason?: ReturnType<typeof comparisonBlocker>; unverifiedDays?: number };

export const audiences = { combined: "Likely human + uncertain", likely_human: "Likely human", uncertain: "Uncertain" };
export type Audience = keyof typeof audiences;
export function audienceSql(audience: Audience = "combined") {
  if (audience === "likely_human") return "= 'likely_human'";
  if (audience === "uncertain") return "= 'uncertain'";
  return "IN ('likely_human','uncertain')";
}
export function readEngagementOverview(db: DatabaseSync, range: OverviewRange, now = new Date(), audience: Audience = "combined"): EngagementOverview {
  const periods = comparisonPeriods(range, now);
  const window = ({ start, end }: typeof periods.current, includeEnd: boolean): OverviewCounts => {
    const sessionTime = " AND s.started_at " + (includeEnd ? "<=" : "<") + " datetime(?)" +
      (start === null ? "" : " AND s.started_at >= datetime(?)");
    const params = [new Date(end).toISOString()];
    if (start !== null) params.push(new Date(start).toISOString());
    const session = db.prepare(`SELECT COUNT(*) AS sessions,
      COALESCE(SUM(CASE WHEN s.engagement_level IN ('engaged','deep') THEN 1 ELSE 0 END), 0) AS engaged,
      COALESCE(SUM(CASE WHEN s.engagement_level = 'deep' THEN 1 ELSE 0 END), 0) AS deep
      FROM engagement_sessions s WHERE s.actor_class ${audienceSql(audience)}${sessionTime}`).get(...params) as { sessions: number; engaged: number; deep: number };
    const views = db.prepare(`SELECT COUNT(*) AS pageViews FROM engagement_events e JOIN engagement_sessions s ON s.session_id = e.session_id
      WHERE s.actor_class ${audienceSql(audience)} AND e.event_type = 'page_view'${sessionTime}`).get(...params) as { pageViews: number };
    const enquiries = db.prepare(`SELECT COUNT(*) AS count FROM engagement_events e
      JOIN engagement_sessions s USING(session_id)
      WHERE s.actor_class ${audienceSql(audience)} AND e.event_type='action' AND e.detail='contact_submission'${sessionTime}`).get(...params) as { count: number };
    return { ...session, pageViews: views.pageViews, enquiries: enquiries.count };
  };
  const current = window(periods.current, true);
  const previous = periods.previous && window(periods.previous, false);
  return { current, previous, ...comparisonCoverage(db, periods, audience, current.sessions, previous?.sessions ?? 0) };
}

export function comparisonCoverage(db: DatabaseSync, periods: ReturnType<typeof comparisonPeriods>, audience: Audience,
  currentSessions: number, previousSessions: number) {
  const end = new Date(periods.current.end).toISOString();
  const trackingStart = (db.prepare(`SELECT MIN(started_at) AS started FROM engagement_sessions
    WHERE actor_class ${audienceSql("combined")} AND started_at <= datetime(?)`).get(end) as { started: string | null }).started;
  let unverifiedDays = 0;
  let consistentRules = true;
  if (periods.previous) {
    const start = new Date(periods.previous.start).toISOString();
    // Use all non-automated traffic for coverage. A quiet audience segment
    // should not by itself suggest a site-wide gap.
    const { days } = db.prepare(`SELECT COUNT(DISTINCT CAST((unixepoch(started_at) - unixepoch(?)) / 86400 AS INTEGER)) AS days
      FROM engagement_sessions WHERE actor_class ${audienceSql("combined")}
      AND started_at >= datetime(?) AND started_at < datetime(?)`).get(start, start, end) as { days: number };
    unverifiedDays = (periods.current.end - periods.previous.start) / dayMs - days;
    const hasVersion = (db.prepare("PRAGMA table_info(engagement_sessions)").all() as Array<{ name: string }>).some(column => column.name === "measurement_version");
    if (hasVersion) {
      const versions = db.prepare(`SELECT DISTINCT measurement_version FROM engagement_sessions
        WHERE actor_class ${audienceSql(audience)} AND started_at >= datetime(?) AND started_at <= datetime(?)`).all(start, end);
      consistentRules = versions.length === 1;
    }
  }
  const comparisonReason = comparisonBlocker({
    currentSessions, previousSessions,
    previousStart: periods.previous?.start ?? null,
    trackingStart: trackingStart ? Date.parse(trackingStart.replace(" ", "T") + "Z") : null,
    consistentRules, unverifiedDays,
  });
  return { trackingStart, comparisonAvailable: comparisonReason === null, comparisonReason, unverifiedDays } as const;
}

export function overviewShare(numerator: number, denominator: number): number | null {
  return denominator >= minimumSample ? Math.round((numerator / denominator) * 100) : null;
}
