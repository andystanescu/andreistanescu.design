import { Trend, type TotalTrend } from "./Trend";
import { Breakdown, ReportTable, type Row } from "./ReportTable";
import type { readConversionAttribution } from "@/lib/conversionAttribution";
import { sessionIdleMinutes } from "@/lib/sessionTiming";
import type { ExtensionReporting } from "@/platform/extensions/contract";
import { reportingLabels } from "@/platform/extensions/reportingLabels";
import { intentLabels, pageName } from "../VisitorJourneys/VisitorJourneys";
import { CountingDetails } from "./CountingDetails";
import { Ranking } from "./DropOffPanel";
import { rate } from "./HighIntentPanel";
import { IntentFindings } from "./IntentFindings";
import type { readIntentEnquiryRates } from "@/lib/intentEnquiryRates";
import shared from "./EngagementOverview.module.css";
import styles from "./CvActivity.module.css";

type Report = ReturnType<typeof readConversionAttribution>;
type Props = {
  validation: ReturnType<typeof readIntentEnquiryRates>;
  trend?: TotalTrend;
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
  const fields = ["eligible", null, "highIntent", "converted"] as const;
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
      {metrics.map(([label, count], index) => <div className={styles.metric} key={label}>
        <h3>{label}</h3>
        <strong className={shared.value}>{count.toLocaleString()}</strong>
        <div className={shared.track} aria-hidden="true">
          <span style={{ width: (reached.sessions ? 100 * count / reached.sessions : 0) + "%" }} />
        </div>
        {fields[index] && <Trend data={props.trend} field={fields[index]} actual={count} />}
      </div>)}
      <div className={styles.metric}>
        <h3>Enquiry rate</h3>
        <strong className={shared.value}>{rate(data.overall.conversionRate)}</strong>
        <Trend data={props.trend} field="conversionRate" />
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
      <IntentFindings report={props.validation} />
      <CountingDetails>
        <p><strong>Signal validation.</strong> Only completed sessions count after {sessionIdleMinutes} minutes of inactivity. Compare sessions with each signal against those without it. Each exact combination is compared with all remaining sessions. Rates require verified tracking and 20 sessions per group.</p>
        <p><strong>Repeated findings.</strong> Both periods need at least 20 matching sessions, 40 others and 10 enquiries in total. Rates must differ by at least two percentage points in the same direction with separate 95% confidence intervals. Combinations rank by their smaller advantage across the two periods. These comparisons are exploratory.</p>
        <p><strong>Enquiry quality.</strong> Each completed session uses the current classification of its first accepted form. Unlinked includes historical or deleted submissions. Unreviewed means a linked form awaits a decision. Converted in this breakdown means confirmed work. The funnel above counts accepted forms.</p>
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
