import { conversionRate } from "./conversionFunnel.ts";
import type { DatabaseSync } from "node:sqlite";
import { acquisitionChannel, normalizeJourneySource } from "./acquisition.ts";
import { displayJourneyCountry, normalizeJourneyCountry } from "./journeyContext.ts";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { add, emptyCounts, metrics, performanceRows, type Counts } from "./performanceMetrics.ts";

type Channel = ReturnType<typeof acquisitionChannel>;

function group<K>(groups: Map<K, Counts>, key: K) {
  const existing = groups.get(key);
  if (existing) return existing;
  const counts = emptyCounts();
  groups.set(key, counts);
  return counts;
}

/** Session-based source report. Keep repeated actions separate from unique converting sessions. */
export function readAcquisitionPerformance(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const rows = performanceRows(db, range, audience, now);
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
