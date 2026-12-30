import type { ReactNode } from "react";
import type { readConversionAttribution } from "@/lib/conversionAttribution";
import { sessionIdleMinutes } from "@/lib/sessionTiming";
import type { ExtensionReporting } from "@/platform/extensions/contract";
import { reportingLabels } from "@/platform/extensions/reportingLabels";
import { intentLabels, pageName } from "../VisitorJourneys/VisitorJourneys";
import { CountingDetails } from "./CountingDetails";
import { Ranking } from "./DropOffPanel";
import { rate } from "./HighIntentPanel";
import shared from "./EngagementOverview.module.css";
import styles from "./CvActivity.module.css";
import disclosure from "./CountingDetails.module.css";

type Report = ReturnType<typeof readConversionAttribution>;
type Props = {
  data: Report;
  period: string;
  audience: string;
  titles: Record<string, string>;
  reporting: readonly ExtensionReporting[];
};

function duration(seconds: number | null) {
  if (seconds === null) return "—";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return [hours && hours + "h", (hours || minutes) && minutes + "m", seconds % 60 + "s"].filter(Boolean).join(" ");
}

function Breakdown({ title, children }: { title: string; children: ReactNode }) {
  return <details className={disclosure.countingDetails}>
    <summary>{title}<span className={disclosure.disclosureIcon} aria-hidden="true" /></summary>
    {children}
  </details>;
}

type Row = [string, ...ReactNode[]];

function ReportTable({ title, headings, rows, total }: {
  title: string; headings: string[]; rows: Row[]; total?: Row;
}) {
  function renderRow([label, ...values]: Row) {
    return <tr key={label}>
      <th scope="row">{label}</th>
      {values.map((value, i) => <td key={headings[i + 1]} data-label={headings[i + 1]}>{value}</td>)}
    </tr>;
  }
  return <table className={`${styles.table} ${styles.reportTable}`} aria-label={title}>
    <thead><tr>{headings.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
    <tbody>{rows.map(renderRow)}</tbody>
    {total && <tfoot>{renderRow(total)}</tfoot>}
  </table>;
}

function Funnel({ funnel }: { funnel: Report["funnel"] }) {
  const { steps, bypasses, engagedAfterIntent } = funnel;
  function outcome(count: number, share: number | null) {
    return <>{count.toLocaleString()}{share !== null && <small>{rate(share)}</small>}</>;
  }
  function row(label: string, step: typeof steps.sessions): Row {
    return [label, step.entered, outcome(step.advanced, step.progressionRate),
      outcome(step.skipped, step.skipRate), outcome(step.dropped, step.dropOffRate), step.pending];
  }
  return <Breakdown title="Conversion funnel">
    <ReportTable title="Progression by first milestone" headings={["Step", "Entered", "Advanced", "Skipped ahead", "Dropped off", "Pending"]}
      rows={[row("Session to engagement", steps.sessions), row("Engagement to high intent", steps.engagement),
        row("High intent to enquiry", steps.highIntent)]} />
    <p className={shared.sampleNote}>High intent came first in {bypasses.intentFirst} sessions. Of those, {engagedAfterIntent} later engaged with content.
      Direct enquiries · {bypasses.direct} · Enquiries after engagement without high intent · {bypasses.enquiryAfterEngagement}</p>
  </Breakdown>;
}

function Attribution({ data }: { data: Report }) {
  function cohort(label: string, group: Report["overall"]): Row {
    return [label, group.sessions, group.converted, rate(group.conversionRate)];
  }
  return <Breakdown title="Conversion attribution">
    <ReportTable title="Conversion by intent" headings={["Session group", "Sessions", "Converted", "Rate"]}
      rows={[cohort("With high intent", data.withIntent), cohort("Without high intent", data.withoutIntent)]}
      total={cohort("All eligible sessions", data.overall)} />
    <ReportTable title="Signals before the first enquiry" headings={["Signal", "Sessions", "Converted", "Rate", "First signal", "Last signal"]}
      rows={data.signals.map(s => [intentLabels[s.signal], s.sessions, s.converted, rate(s.conversionRate), s.first, s.last])} />
    <p className={shared.sampleNote}>A session can qualify through several signals. First and last count only sessions that led to an enquiry.</p>
  </Breakdown>;
}

function Timing({ data: { timeToConversion: timing }, titles, reporting }: Props) {
  const labels = reportingLabels(reporting);
  const { overall } = timing;
  function row(label: string, group: typeof overall): Row {
    return [label, group.sessions, duration(group.medianElapsedSeconds), duration(group.medianActiveSeconds),
      group.medianPageViews ?? "—", group.medianDistinctPages ?? "—", group.medianEngagedPages ?? "—"];
  }
  return <Breakdown title="Time to conversion">
    <ReportTable title="Median activity before the first enquiry"
      headings={["Enquiry path", "Sessions", "Elapsed", "Active", "Views", "Distinct pages", "Engaged pages"]}
      rows={[row("Direct", timing.direct), row("Content only", timing.contentOnly), row("High intent only", timing.intentOnly),
        row("Content and high intent", timing.contentAndIntent)]}
      total={row("All converted sessions", overall)} />
    <p className={shared.sampleNote}>Medians before the first enquiry. Of {overall.sessions} converted sessions, {overall.timedSessions} had
      valid timing, {overall.withRecordedAttention} recorded active time, {overall.withPageViews} recorded page views and {overall.withEngagedContent} met a content engagement threshold.</p>
    {timing.engagedContent.length > 0 && <Ranking title="Engaged pages by converted sessions" total={overall.sessions}
      rows={timing.engagedContent.map(({ pageKey, sessions }) => ({
        key: pageKey, label: pageName({ page_key: pageKey }, titles, labels), sessions,
      }))} />}
  </Breakdown>;
}

export function ConversionPanel(props: Props) {
  const { data, audience, period } = props;
  const { reached } = data.funnel;
  const metrics = [
    ["Eligible sessions", reached.sessions], ["Engaged with content", reached.engaged],
    ["High intent", reached.highIntent], ["Converted sessions", reached.enquiries],
  ] as const;
  return <section className={`${shared.card} ${styles.panel}`} aria-labelledby="conversion-effectiveness">
    <header className={shared.header}>
      <div><h2 id="conversion-effectiveness">Conversion effectiveness</h2><p>Sessions that reached each milestone</p></div>
      <p>{audience} · {period}</p>
    </header>
    <div className={styles.strip}>
      {metrics.map(([label, count]) => <div className={styles.metric} key={label}>
        <h3>{label}</h3>
        <strong className={shared.value}>{count.toLocaleString()}</strong>
        <div className={shared.track} aria-hidden="true">
          <span style={{ width: (reached.sessions ? 100 * count / reached.sessions : 0) + "%" }} />
        </div>
      </div>)}
      <div className={styles.metric}>
        <h3>Enquiry rate</h3>
        <strong className={shared.value}>{rate(data.overall.conversionRate)}</strong>
        <p className={shared.extra}>{reached.sessions < 20 ? "Needs 20 eligible sessions" : "Of eligible sessions"}</p>
      </div>
    </div>
    {!reached.enquiries && <p className={shared.sampleNote}>{reached.sessions
      ? "No eligible sessions led to an enquiry in this period. Timing will appear after the first enquiry."
      : "No eligible sessions for this audience and period."}</p>}
    <div className={styles.details}>
      {reached.sessions > 0 && <>
        <Funnel funnel={data.funnel} />
        <Attribution data={data} />
        {reached.enquiries > 0 && <Timing {...props} />}
      </>}
      <CountingDetails>
        <p><strong>Coverage.</strong> Each eligible tab session counts once, through its first accepted enquiry. The overview counts individual forms. Older sessions excluded · {data.excluded}.</p>
        <p><strong>Funnel.</strong> The top row counts each milestone independently. The funnel follows the first recorded order. Visitors can skip a step. Later reading still counts toward reach.</p>
        <p><strong>Rates.</strong> Enquiry rates include active sessions. Each step excludes pending sessions from its rates. After {sessionIdleMinutes} minutes of inactivity, a pending session counts as dropped at its last step. Rates require 20 sessions in their own group.</p>
        <p><strong>Attribution.</strong> Direct means no prior engaged content or high-intent signal was recorded. The first and last signals can be the same. These associations cannot establish why someone enquired.</p>
        <p><strong>Timing.</strong> Elapsed time includes pauses. Active time includes recorded attention on Contact. Late batches can leave gaps. A dash indicates insufficient data. Zero means no activity of that kind was recorded or the events occurred in the same second.</p>
        <p><strong>Pages.</strong> Views include repeat visits. Engaged pages meet their own engagement threshold and exclude Contact. Each ranked page counts once per converted session.</p>
      </CountingDetails>
    </div>
  </section>;
}
