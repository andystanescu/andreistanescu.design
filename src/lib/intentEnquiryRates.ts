import type { DatabaseSync } from "node:sqlite";
import { comparisonPeriods, dayMs } from "./comparisonRules.ts";
import { completionCutoff } from "./dropOff.ts";
import { audienceSql, comparisonCoverage, type Audience, type OverviewRange } from "./engagementOverview.ts";
import { highIntentRules, intentTimeline, type signalNames } from "./highIntent.ts";
import { validateIntentEvidence, validationRate } from "./intentValidation.ts";
import type { EnquiryQuality } from "./enquiryQuality.ts";

type Signal = keyof typeof signalNames;
type Counts = { sessions: number; enquiries: number };
type Row = Counts & { recent: number; flags: number; quality: EnquiryQuality | "unreviewed" | "unlinked" };
const bits = { cv: 1, contact: 2, work: 4, unlock: 8 } satisfies Record<Signal, number>;

// A recorded event establishes that its instrumentation existed by this date.
// Use site-wide evidence, independent of the audience being compared.
function observedSince(db: DatabaseSync, now: Date) {
  return db.prepare(`
    SELECT MIN(CASE WHEN e.event_type='action' AND detail='contact_submission' THEN unixepoch(e.created_at) END) AS enquiry,
      MIN(CASE WHEN e.event_type='action' AND detail='cv_served' THEN unixepoch(e.created_at) END) AS cv,
      MIN(CASE WHEN e.event_type='action' AND detail='contact_cta' THEN unixepoch(e.created_at) END) AS contact,
      MIN(CASE WHEN e.event_type='attention' AND page_key='/contact' THEN unixepoch(e.created_at) END) AS attention,
      MIN(CASE WHEN e.event_type='attention' AND content_type='case_study' THEN unixepoch(e.created_at) END) AS work,
      MIN(CASE WHEN e.event_type='action' AND detail='case_unlock' AND content_type='case_study' THEN unixepoch(e.created_at) END) AS unlock
    FROM engagement_sessions s JOIN engagement_events e USING(session_id)
    WHERE actor_class ${audienceSql("combined")} AND s.measurement_version=? AND e.created_at<=datetime(?)
      AND e.event_type IN ('action','attention')
  `).get(highIntentRules.version, now.toISOString()) as Record<Signal | "attention" | "enquiry", number | null>;
}

export function readIntentEnquiryRates(db: DatabaseSync, range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const periods = comparisonPeriods(range, now);
  const start = periods.previous?.start ?? null;
  const boundary = periods.current.start;
  const { sql, params } = intentTimeline(range, audience, now, undefined, start);
  // Aggregate the 16 possible signal combinations once. Each row belongs
  // to exactly one side of every individual comparison.
  const rows = db.prepare(`${sql}, completed AS (
    SELECT (? IS NULL OR s.started_at >= datetime(?)) AS recent,
      COALESCE(${bits.cv}*q.served + ${bits.contact}*q.considered +
        ${bits.work}*q.compared + ${bits.unlock}*q.unlocked, 0) AS flags,
      o.first_enquiry, CASE WHEN sub.id IS NULL THEN 'unlinked' ELSE COALESCE(sub.quality,'unreviewed') END AS quality
    FROM selected a JOIN engagement_sessions s USING(session_id)
    LEFT JOIN qualified q USING(session_id) LEFT JOIN outcomes o USING(session_id)
    LEFT JOIN engagement_events first ON first.id = o.first_enquiry
    LEFT JOIN submissions sub ON sub.engagement_event_key = first.event_key AND sub.blocked = 0
    WHERE a.measurement_version >= ? AND s.last_seen_at <= datetime(?)
  ) SELECT recent, flags, quality, COUNT(*) AS sessions, COUNT(first_enquiry) AS enquiries
    FROM completed GROUP BY recent, flags, quality`).all(...params, boundary, boundary === null ? null : new Date(boundary).toISOString(),
      highIntentRules.version, completionCutoff(now)) as Row[];
  const total = (recent: number) => rows.reduce((n, row) => n + (row.recent === recent ? row.sessions : 0), 0);
  const coverage = comparisonCoverage(db, periods, audience, total(1), total(0));
  const since = observedSince(db, now);

  function windowCoverage(from: number | null, to: number, inclusive: boolean) {
    if (from === null) return false;
    const { days, changed } = db.prepare(`
      SELECT COUNT(DISTINCT CASE WHEN started_at < datetime(?) THEN
        CAST((unixepoch(started_at) - unixepoch(?)) / 86400 AS INTEGER) END) AS days,
        MAX(actor_class ${audienceSql(audience)} AND measurement_version <> ?) AS changed
      FROM engagement_sessions WHERE actor_class ${audienceSql("combined")}
        AND started_at >= datetime(?) AND started_at ${inclusive ? "<=" : "<"} datetime(?)
    `).get(new Date(to).toISOString(), new Date(from).toISOString(), highIntentRules.version,
      new Date(from).toISOString(), new Date(to).toISOString()) as { days: number; changed: number | null };
    return !changed && days === (to - from) / dayMs;
  }
  const currentCovered = windowCoverage(boundary, periods.current.end, true);
  const previousCovered = periods.previous && windowCoverage(periods.previous.start, periods.previous.end, false);

  const keys = Object.keys(bits) as Signal[];
  function qualityFor(matches: (flags: number) => boolean) {
    const counts = { relevant: 0, irrelevant: 0, qualified: 0, converted: 0, unreviewed: 0, unlinked: 0 };
    for (const row of rows) if (row.recent && matches(row.flags)) counts[row.quality] += row.enquiries;
    return counts;
  }
  function comparison(key: Signal | number | "any", recent: number, from: number | null, covered: boolean) {
    const known = (time: number | null) => time !== null && from !== null && time * 1000 <= from;
    // An exact set also requires evidence that absent signals could be observed.
    const required = typeof key === "number" || key === "any" ? keys : [key];
    const metricCovered = covered && known(since.enquiry) && required.every(signal =>
      known(since[signal]) && (signal !== "contact" || known(since.attention)));
    const signal = { sessions: 0, enquiries: 0 };
    const reference = { sessions: 0, enquiries: 0 };
    for (const row of rows) {
      if (row.recent !== recent) continue;
      const matches = typeof key === "number" ? row.flags === key : key === "any" ? row.flags !== 0 : Boolean(row.flags & bits[key]);
      const group = matches ? signal : reference;
      group.sessions += row.sessions;
      group.enquiries += row.enquiries;
    }
    const report = (sample: Counts) => ({ ...sample, rate: metricCovered ? validationRate(sample) : null });
    return { metricCovered, signal: report(signal), reference: report(reference) };
  }

  function evaluate(key: Signal | number | "any") {
    const current = comparison(key, 1, boundary, currentCovered);
    const previous = periods.previous ? comparison(key, 0, start, !!previousCovered) : null;
    const finding = validateIntentEvidence({ ...coverage, range, audience, completedOnly: true,
      metricCovered: current.metricCovered && !!previous?.metricCovered }, current, previous);
    return { current, previous, finding };
  }
  const combinations = [];
  for (let mask = 1; mask < 2 ** keys.length; mask++) {
    const members = keys.filter(key => mask & bits[key]);
    if (members.length < 2) continue;
    const result = evaluate(mask);
    const gap = (period: ReturnType<typeof comparison> | null) =>
      period && period.signal.rate !== null && period.reference.rate !== null
        ? 100 * (period.signal.rate - period.reference.rate) : null;
    const currentPoints = gap(result.current);
    const previousPoints = gap(result.previous);
    const repeatedPoints = result.finding === "higher" && currentPoints !== null && previousPoints !== null
      ? Math.min(currentPoints, previousPoints) : null;
    combinations.push({ members, ...result, currentPoints, previousPoints, repeatedPoints });
  }
  // Exploratory ordering only. Each comparison has its own reference group.
  const rankedCombinations = combinations.flatMap(item => item.repeatedPoints === null
    ? [] : [{ ...item, repeatedPoints: item.repeatedPoints }])
    .sort((a, b) => b.repeatedPoints - a.repeatedPoints);
  const quality = {
    total: qualityFor(() => true), none: qualityFor(flags => flags === 0),
    any: qualityFor(flags => flags !== 0),
    signals: keys.map(key => ({ key, counts: qualityFor(flags => Boolean(flags & bits[key])) })),
  };
  return { periods, audience, coverage, combinations, rankedCombinations, quality, any: evaluate("any"), signals: {
    cv: evaluate("cv"), contact: evaluate("contact"), work: evaluate("work"), unlock: evaluate("unlock"),
  } };
}
