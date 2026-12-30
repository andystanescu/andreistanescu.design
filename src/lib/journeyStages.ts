import type { DatabaseSync } from "node:sqlite";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { intentTimeline, signalNames } from "./highIntent.ts";

export type JourneyStage = "browsing" | "engaged" | "high_intent" | "enquiry";
const signalColumns = { cv_served: "served", contact_considered: "considered", work_compared: "compared", case_unlock: "unlocked" } as const;
export type JourneyFilters = { stages: JourneyStage[]; signals: (keyof typeof signalColumns)[] };
function values(input: unknown): unknown[] {
  return [...new Set(Array.isArray(input) ? input : [input])];
}
export function parseJourneyFilters(stage: unknown, signal: unknown): JourneyFilters {
  return {
    stages: values(stage).filter((v): v is JourneyStage =>
      v === "browsing" || v === "engaged" || v === "high_intent" || v === "enquiry"),
    signals: values(signal).filter((v): v is keyof typeof signalColumns =>
      typeof v === "string" && Object.hasOwn(signalColumns, v)),
  };
}

type Reason = keyof typeof signalNames;
type Evidence = {
  session_id: string;
  stage: JourneyStage;
  measurement_version: number;
  enquiry: number | null;
  reason: Reason | null;
  page_key: string | null;
  created_at: string | null;
  visit_number: number;
  served: number | null;
  considered: number | null;
  compared: number | null;
  unlocked: number | null;
};

function classify(row: Evidence) {
  const stage = row.stage;
  const contacted = row.enquiry !== null;
  const firstIntent = row.reason ? {
    signal: signalNames[row.reason],
    pageKey: row.page_key,
    at: row.created_at,
    visitNumber: row.visit_number || null,
  } : null;
  const flags = { cv: row.served, contact: row.considered, work: row.compared, unlock: row.unlocked };
  const signals = (Object.keys(flags) as Reason[]).filter(key => flags[key]).map(key => signalNames[key]);
  return {
    stage, contacted, intentEligible: row.measurement_version >= 2, firstIntent, signals,
    enquiryAfterIntent: contacted && firstIntent !== null,
  };
}

// Keep the same precedence for filtered totals and the individual journey badges.
function classifiedTimeline(range: OverviewRange, audience: Audience, now: Date, sessionIds?: readonly string[]) {
  const { sql, params } = intentTimeline(range, audience, now, sessionIds);
  return {
    sql: `${sql}, evidence AS (
      SELECT s.session_id, s.measurement_version, s.engagement_level, s.started_at,
        CASE WHEN s.measurement_version >= 2 THEN o.first_enquiry ELSE (
          SELECT MIN(id) FROM engagement_events WHERE session_id=s.session_id
          AND event_type='action' AND detail='contact_submission' AND created_at<=datetime(?)
        ) END AS enquiry,
        q.first_intent, q.served, q.considered, q.compared, q.unlocked
      FROM selected JOIN engagement_sessions s USING(session_id)
      LEFT JOIN qualified q USING(session_id)
      LEFT JOIN outcomes o USING(session_id)
    ), classified AS (
      SELECT *, CASE
        WHEN enquiry IS NOT NULL THEN 'enquiry'
        WHEN first_intent IS NOT NULL THEN 'high_intent'
        WHEN engagement_level IN ('engaged','deep') THEN 'engaged'
        ELSE 'browsing' END AS stage
      FROM evidence
    )`,
    params: [...params, now.toISOString()],
  };
}

export function filteredJourneyPage(db: DatabaseSync, range: OverviewRange, audience: Audience, now: Date,
  filters: JourneyFilters, requestedPage: number, pageSize: number) {
  const { sql, params } = classifiedTimeline(range, audience, now);
  const { stages, signals } = parseJourneyFilters(filters.stages, filters.signals);
  const rows = db.prepare(`${sql}, matches AS (
    SELECT c.session_id, COUNT(*) OVER () AS total,
      ROW_NUMBER() OVER (ORDER BY c.started_at DESC, c.session_id) AS position
    FROM classified c WHERE EXISTS (SELECT 1 FROM engagement_pages p WHERE p.session_id=c.session_id)
      ${stages.length ? "AND stage IN (" + stages.map(() => "?").join(",") + ")" : ""}
      ${signals.length ? "AND (" + signals.map(signal => "c." + signalColumns[signal] + "=1").join(" OR ") + ")" : ""}
  )
  SELECT session_id, total FROM matches
  WHERE CAST((position-1)/? AS INTEGER) = MIN(?, CAST((total-1)/? AS INTEGER)) ORDER BY position`)
    .all(...params, ...stages, pageSize, requestedPage - 1, pageSize) as { session_id: string; total: number }[];
  return { total: rows[0]?.total ?? 0, ids: rows.map(row => row.session_id) };
}

/** Classify only the requested journeys, using their complete history before display limits. */
export function readJourneyStages(db: DatabaseSync, range: OverviewRange, audience: Audience, now: Date, sessionIds: readonly string[]) {
  const result = new Map<string, ReturnType<typeof classify>>();
  if (!sessionIds.length) return result;
  const { sql, params } = classifiedTimeline(range, audience, now, sessionIds);
  const rows = db.prepare(`${sql}
    SELECT q.session_id, q.stage, q.measurement_version, q.enquiry,
      CASE WHEN e.id IS NOT NULL THEN (
        SELECT COUNT(*) FROM engagement_events v WHERE v.session_id=q.session_id
          AND v.page_key=e.page_key AND v.event_type='page_view' AND v.id<e.id AND v.created_at<=datetime(?)
      ) ELSE 0 END AS visit_number,
      t.reason, e.page_key, e.created_at, q.served, q.considered, q.compared, q.unlocked
    FROM classified q
    LEFT JOIN triggers t ON t.session_id=q.session_id AND t.id=q.first_intent
    LEFT JOIN engagement_events e ON e.id=q.first_intent
  `).all(...params, now.toISOString()) as Evidence[];
  for (const row of rows) result.set(row.session_id, classify(row));
  return result;
}
