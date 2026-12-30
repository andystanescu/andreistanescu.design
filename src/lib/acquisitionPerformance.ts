import type { DatabaseSync } from "node:sqlite";
import { acquisitionChannel, normalizeJourneySource } from "./acquisition.ts";
import { displayJourneyCountry, normalizeJourneyCountry } from "./journeyContext.ts";
import { conversionRate } from "./conversionFunnel.ts";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { intentTimeline } from "./highIntent.ts";

function emptyCounts() {
  return {
    sessions: 0, engaged: 0, deep: 0, eligible: 0, highIntent: 0,
    enquiries: 0, converted: 0, convertedAfterIntent: 0,
    cvDownloads: 0, cvDownloadSessions: 0, caseUnlocks: 0, caseUnlockSessions: 0,
  };
}

type Counts = ReturnType<typeof emptyCounts>;
type Channel = ReturnType<typeof acquisitionChannel>;
const fields = Object.keys(emptyCounts()) as (keyof Counts)[];

function add(target: Counts, row: Counts) {
  for (const key of fields) target[key] += row[key];
}

function metrics(counts: Counts) {
  const { sessions, engaged, eligible, highIntent, converted, convertedAfterIntent } = counts;
  return {
    ...counts,
    excluded: sessions - eligible,
    engagementRate: conversionRate(engaged, sessions),
    highIntentRate: conversionRate(highIntent, eligible),
    conversionRate: conversionRate(converted, eligible),
    enquiryRateAfterIntent: conversionRate(convertedAfterIntent, highIntent),
  };
}

function group<K>(groups: Map<K, Counts>, key: K) {
  const existing = groups.get(key);
  if (existing) return existing;
  const counts = emptyCounts();
  groups.set(key, counts);
  return counts;
}

/** Session-based source report. Keep repeated actions separate from unique converting sessions. */
export function readAcquisitionPerformance(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const { sql, params } = intentTimeline(range, audience, now);
  // Include historical linked actions and post-enquiry activity in action totals.
  // Only the shared qualification timeline can assign pre-enquiry intent.
  const rows = db.prepare(`${sql}, actions AS (
    SELECT e.session_id,
      SUM(e.detail='contact_submission') AS forms,
      SUM(e.detail='cv_served') AS downloads,
      SUM(e.detail='case_unlock' AND e.content_type='case_study') AS unlocks
    FROM selected JOIN engagement_events e USING(session_id)
    WHERE e.event_type='action' AND e.created_at<=datetime(?)
      AND e.detail IN ('contact_submission','cv_served','case_unlock')
    GROUP BY e.session_id
  )
  SELECT s.source, s.country, COUNT(*) AS sessions,
    SUM(s.engagement_level IN ('engaged','deep')) AS engaged,
    SUM(s.engagement_level='deep') AS deep,
    SUM(a.measurement_version>=2) AS eligible,
    COUNT(q.first_intent) AS highIntent,
    COALESCE(SUM(x.forms),0) AS enquiries,
    COUNT(o.first_enquiry) AS converted,
    COUNT(CASE WHEN o.first_enquiry IS NOT NULL THEN q.first_intent END) AS convertedAfterIntent,
    COALESCE(SUM(x.downloads),0) AS cvDownloads,
    COUNT(CASE WHEN x.downloads>0 THEN 1 END) AS cvDownloadSessions,
    COALESCE(SUM(x.unlocks),0) AS caseUnlocks,
    COUNT(CASE WHEN x.unlocks>0 THEN 1 END) AS caseUnlockSessions
  FROM selected a JOIN engagement_sessions s USING(session_id)
  LEFT JOIN actions x USING(session_id)
  LEFT JOIN qualified q USING(session_id)
  LEFT JOIN outcomes o USING(session_id)
  GROUP BY s.source, s.country`).iterate(...params, now.toISOString()) as IterableIterator<Counts & { source: string; country: string }>;

  const sources = new Map<string, Counts>();
  const channels = new Map<Channel, Counts>();
  const countries = new Map<string, Counts>();
  const unavailable = emptyCounts();
  const totals = emptyCounts();
  for (const row of rows) {
    const source = normalizeJourneySource(row.source);
    add(group(sources, source), row);
    add(group(channels, acquisitionChannel(source)), row);
    const code = normalizeJourneyCountry(row.country);
    add(code ? group(countries, code) : unavailable, row);
    add(totals, row);
  }
  return {
    totals: metrics(totals),
    geography: {
      knownSessions: totals.sessions - unavailable.sessions,
      coverageRate: conversionRate(totals.sessions - unavailable.sessions, totals.sessions),
      unavailable,
      countries: Array.from(countries, ([code, counts]) => ({
        code, name: displayJourneyCountry(code), ...metrics(counts),
      })).sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name, "en-GB")),
    },
    sources: Array.from(sources, ([source, counts]) => ({ source, channel: acquisitionChannel(source), ...metrics(counts) }))
      .sort((a, b) => b.sessions - a.sessions || a.source.localeCompare(b.source)),
    channels: Array.from(channels, ([channel, counts]) => ({ channel, ...metrics(counts) }))
      .sort((a, b) => b.sessions - a.sessions || a.channel.localeCompare(b.channel)),
  };
}
