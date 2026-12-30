import { Trend, type Trends } from "./Trend";
import type { readAcquisitionPerformance } from "@/lib/acquisitionPerformance";
import { CountingDetails } from "./CountingDetails";
import { rate } from "./HighIntentPanel";
import { Breakdown, ReportTable, type Row } from "./ReportTable";
import shared from "./EngagementOverview.module.css";
import styles from "./CvActivity.module.css";

type Report = ReturnType<typeof readAcquisitionPerformance>;
type Metrics = Report["totals"];
type Counts = Report["geography"]["unavailable"];

function sessions(count: number) {
  return count.toLocaleString() + (count === 1 ? " session" : " sessions");
}

function performanceRow(label: string, group: Metrics | Counts, trend?: Trends["channels"][number] | Trends["sources"][number]): Row {
  const rates = "engagementRate" in group ? group : null;
  return [
    label,
    <>{group.sessions.toLocaleString()}<Trend data={trend} field="sessions" /><small>{group.eligible} eligible</small></>,
    <>{group.engaged}{rates && ` · ${rate(rates.engagementRate)}`}<Trend data={trend} field="engagementRate" compact /><small>{group.deep} deep</small></>,
    <>{group.highIntent}{rates && ` · ${rate(rates.highIntentRate)}`}
      <Trend data={trend} field="highIntentRate" compact /><small>{group.convertedAfterIntent} converted after intent{rates && ` · ${rate(rates.enquiryRateAfterIntent)}`}</small></>,
    <>{group.converted}{rates && ` · ${rate(rates.conversionRate)}`}
      <Trend data={trend} field="conversionRate" compact /><small>{group.enquiries} {group.enquiries === 1 ? "enquiry" : "enquiries"}</small></>,
    <>{group.cvDownloads}<Trend data={trend} field="cvDownloads" compact /><small>{sessions(group.cvDownloadSessions)}</small></>,
    <>{group.caseUnlocks}<Trend data={trend} field="caseUnlocks" compact /><small>{sessions(group.caseUnlockSessions)}</small></>,
  ];
}

function PerformanceTable({ dimension, rows, totals }: { dimension: string; rows: Row[]; totals: Metrics }) {
  return <ReportTable title={`Performance by ${dimension.toLowerCase()}`}
    headings={[dimension, "Sessions", "Engaged", "High intent", "Converted", "CVs served", "Unlocks"]}
    rows={rows} total={performanceRow("All sessions", totals)} />;
}

export function AcquisitionPanel({ data, period, audience, trends }: { trends?: Trends; data: Report; period: string; audience: string }) {
  const { totals, sources, channels, geography } = data;
  const bySource = new Map(trends?.sources.map(row => [row.source, row]));
  const byChannel = new Map(trends?.channels.map(row => [row.channel, row]));
  const { countries, unavailable, knownSessions, coverageRate } = geography;
  const metrics = [
    ["Sessions", totals.sessions],
    ["Channels", channels.length],
    ["Sources", sources.length],
    ["Countries", countries.length],
  ] as const;
  return <section className={`${shared.card} ${styles.panel}`} aria-labelledby="acquisition-effectiveness">
    <header className={shared.header}>
      <div><h2 id="acquisition-effectiveness">Acquisition effectiveness</h2><p>Where sessions started and how often they led to an enquiry</p></div>
      <p>{audience} · {period}</p>
    </header>
    <div className={styles.strip}>
      {metrics.map(([label, count]) => <div className={styles.metric} key={label}>
        <h3>{label}</h3><strong className={shared.value}>{count.toLocaleString()}</strong>
      </div>)}
      <div className={styles.metric}>
        <h3>Country coverage</h3>
        <strong className={shared.value}>{rate(coverageRate)}</strong>
        <p className={shared.extra}>{knownSessions} of {sessions(totals.sessions)} with country data</p>
      </div>
    </div>
    <p className={shared.sampleNote}>{totals.sessions
      ? "Rows are ordered by session count. A dash means fewer than 20 sessions for that rate."
      : "No sessions for this audience and period."}</p>
    <div className={styles.details}>
      {totals.sessions > 0 && <>
        <Breakdown title="Channel performance">
          <PerformanceTable dimension="Channel" totals={totals} rows={channels.map(row => performanceRow(row.channel, row, byChannel.get(row.channel)))} />
        </Breakdown>
        <Breakdown title="Source performance">
          <PerformanceTable dimension="Source" totals={totals} rows={sources.map(row => performanceRow(row.source, row, bySource.get(row.source)))} />
        </Breakdown>
        <Breakdown title="Geographic performance">
          {countries.length ? <PerformanceTable dimension="Country" totals={totals} rows={[
            ...countries.map(row => performanceRow(row.name, row)),
            ...(unavailable.sessions ? [performanceRow("Country unavailable", unavailable)] : []),
          ]} /> : <p className={shared.sampleNote}>Country data is unavailable for this selection.</p>}
        </Breakdown>
      </>}
      <CountingDetails>
        <p><strong>Source.</strong> Each session keeps its first recorded source. Channels group related sources. Tagged links count under Campaign. Direct includes visits with no external referrer.</p>
        <p><strong>Engagement.</strong> Engaged includes deep sessions. The engagement rate uses all sessions in the row. High-intent and conversion rates use sessions with the required tracking. Older sessions excluded from those rates · {totals.excluded}.</p>
        <p><strong>Conversion.</strong> Each eligible session with an accepted enquiry counts once. Enquiry counts include repeat submissions. The rate after intent uses only sessions that qualified before their first enquiry.</p>
        <p><strong>Actions.</strong> CVs served and fresh case study unlocks include repeats, even after an enquiry. The smaller count shows distinct sessions. Previews, redirects and remembered access are excluded.</p>
        <p><strong>Location.</strong> Country coverage measures how often the host supplied a usable location. It estimates where the connection originated. Missing locations count toward totals and have no country rates.</p>
        <p><strong>Sample size.</strong> Each rate needs 20 sessions in its own group. Small differences can still reflect chance. Compare counts alongside rates.</p>
      </CountingDetails>
    </div>
  </section>;
}
