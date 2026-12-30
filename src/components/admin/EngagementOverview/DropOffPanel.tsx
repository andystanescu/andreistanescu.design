import type { readDropOff } from "@/lib/dropOff";
import { sessionIdleMinutes } from "@/lib/sessionTiming";
import type { ExtensionReporting } from "@/platform/extensions/contract";
import { reportingLabels } from "@/platform/extensions/reportingLabels";
import { intentLabels, pageName } from "../VisitorJourneys/VisitorJourneys";
import { CountingDetails } from "./CountingDetails";
import { rate } from "./HighIntentPanel";
import shared from "./EngagementOverview.module.css";
import styles from "./DropOffPanel.module.css";

type Report = ReturnType<typeof readDropOff>;
type Props = {
  data: Report;
  period: string;
  audience: string;
  titles: Record<string, string>;
  reporting: readonly ExtensionReporting[];
};

function Outcome({ title, group }: { title: string; group: Report["highIntent"] }) {
  return <div className={shared.cell}>
    <div className={shared.cellTop}>
      <div className={shared.labelGroup}><h3>{title}</h3></div>
      <div className={shared.numberRow}>
        <strong className={shared.value}>{group.withoutEnquiry.toLocaleString()}</strong>
        {group.withoutEnquiryRate !== null && <span>{rate(group.withoutEnquiryRate)}</span>}
      </div>
    </div>
    <p className={shared.extra}>{group.completed.toLocaleString()} completed {group.completed === 1 ? "session" : "sessions"} · {group.active.toLocaleString()} still active</p>
  </div>;
}

export function Ranking({ title, rows, total }: {
  title: string;
  rows: { key: string | null; label: string; sessions: number }[];
  total: number;
}) {
  function list(items: typeof rows) {
    return <ul className={styles.list}>{items.map(row => <li key={row.key ?? "unknown"}>
      <span>{row.label}</span><strong>{row.sessions.toLocaleString()}</strong>
      <div className={shared.track} aria-hidden="true"><span style={{ width: (100 * row.sessions / total) + "%" }} /></div>
    </li>)}</ul>;
  }
  return <div className={shared.cell}>
    <div className={shared.labelGroup}><h3>{title}</h3></div>
    {list(rows.slice(0, 5))}
    {rows.length > 5 && <details className={styles.more}>
      <summary><span className={styles.collapsed}>Show</span><span className={styles.expanded}>Hide</span> {rows.length - 5} additional {rows.length === 6 ? "page" : "pages"}</summary>
      {list(rows.slice(5))}
    </details>}
  </div>;
}

export function DropOffPanel({ data, period, audience, titles, reporting }: Props) {
  const labels = reportingLabels(reporting);
  const total = data.highIntent.withoutEnquiry;
  return <section className={shared.card} aria-labelledby="drop-off">
    <header className={shared.header}>
      <h2 id="drop-off">Drop-off analysis</h2>
      <p>{audience} · {period}</p>
    </header>
    <div className={styles.pair}>
      <Outcome title="High-intent sessions without an enquiry" group={data.highIntent} />
      <Outcome title="Contact sessions without an enquiry" group={data.contact} />
    </div>
    {total > 0 ? <>
      <p className={shared.sampleNote}>High-intent sessions without an enquiry · {data.highIntentWithoutEnquiryReachingContact.toLocaleString()} of {total.toLocaleString()} reached Contact.</p>
      <div className={styles.pair}>
        <Ranking title="Last page viewed" total={total} rows={data.lastPages.map(({ pageKey, sessions }) => ({
          key: pageKey, label: pageKey ? pageName({ page_key: pageKey }, titles, labels) : "Page unavailable", sessions,
        }))} />
        <Ranking title="Last qualifying signal" total={total} rows={data.lastSignals.map(({ signal, sessions }) => ({
          key: signal, label: intentLabels[signal], sessions,
        }))} />
      </div>
    </> : <p className={shared.sampleNote}>No completed high-intent sessions without an enquiry in this period.</p>}
    {(data.highIntent.withoutEnquiryRate === null || data.contact.withoutEnquiryRate === null) &&
      <p className={shared.sampleNote}>Each rate appears after 20 completed sessions in its group.</p>}
    <div className={styles.details}>
      <CountingDetails>
        <p><strong>Coverage.</strong> Sessions count as complete after {sessionIdleMinutes} minutes without recorded activity. Active sessions and older sessions without reliable tracking are excluded from rates. Journey tags only filter the list above.</p>
        <p><strong>Rates.</strong> Each rate is the share of completed sessions in that group without an accepted enquiry in the same session. The groups can overlap.</p>
        <p><strong>Contact.</strong> A recorded Contact page view counts once per session, even without a qualifying signal. It does not tell us whether the visitor started the form.</p>
        <p><strong>Last activity.</strong> Each completed high-intent session without an enquiry contributes one page and one signal, recorded independently. Bars show the share of those sessions. A visitor may have achieved their goal, such as downloading a CV.</p>
      </CountingDetails>
    </div>
  </section>;
}
