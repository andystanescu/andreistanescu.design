import { EmptyState } from "@/components/EmptyState/EmptyState";
import { minimumSample } from "@/lib/comparisonRules";
import type { readActionableInsights } from "@/lib/actionableInsights";
import type { ExtensionReporting } from "@/platform/extensions/contract";
import { reportingLabels } from "@/platform/extensions/reportingLabels";
import { CountingDetails } from "./CountingDetails";
import { Breakdown } from "./ReportTable";
import { rate } from "./HighIntentPanel";
import shared from "./EngagementOverview.module.css";
import styles from "./ActionableInsights.module.css";

type Report = ReturnType<typeof readActionableInsights>;
type Findings = Report["findings"];
type Sample = { successes: number; sessions: number };
const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

function sample({ successes, sessions }: Sample) {
  return `${number.format(successes)} of ${number.format(sessions)} (${rate(successes / sessions)})`;
}

function describe(item: Findings[number], types: Record<string, string>) {
  const { subject, reference } = item.evidence;
  const gap = number.format(Math.abs(item.differencePoints)) + " percentage points";
  if ("source" in item) {
    return {
      title: item.source,
      category: "Acquisition",
      observation: `This source accounted for ${rate(item.trafficShare)} of eligible traffic and ${rate(item.highIntentShare)} of high-intent sessions.`,
      evidence: `High intent reached ${sample(subject)} sessions from this source versus ${sample(reference)} from all other sources, a gap of ${gap}.`,
      action: "Review the links and landing pages that brought these visitors in. Test a similar placement.",
      href: "#acquisition-effectiveness", link: "View acquisition",
    };
  }
  if ("current" in item) {
    const intent = item.rule === "intentDropOff";
    const overlap = item.current.highIntentAndContactWithoutEnquiry;
    return {
      title: intent ? "High-intent sessions" : "Contact visits",
      category: "Conversion",
      observation: `The share of completed ${intent ? "high-intent sessions" : "sessions that reached Contact"} ending without an enquiry rose by ${gap}.`,
      evidence: `${sample(subject)} this period, up from ${sample(reference)} in the preceding period.` +
        (overlap ? ` ${number.format(overlap)} of the current sessions without an enquiry included both high intent and a Contact visit.` : ""),
      action: intent ? "Check the last pages and qualifying actions. Look for places where the next step is unclear."
        : "Test the contact form on mobile and desktop. Check for unclear requirements and validation errors.",
      href: intent ? "#drop-off" : "/contact", link: intent ? "View drop-off" : "View Contact",
    };
  }

  const page = {
    title: item.title || item.path, category: types[item.contentType] ?? "Content",
    href: item.path, link: "View page",
  };
  const evidence = item.evidence;
  if (evidence.rule === "enquiryContribution") {
    return {
      ...page,
      observation: `In both periods, visitors enquired more often after viewing this page than after viewing comparable pages. The current gap is ${gap}.`,
      evidence: `This period, ${sample(subject)} sessions included a later enquiry, compared with ${sample(reference)} for peers. Previously, the figures were ${sample(evidence.previous.subject)} and ${sample(evidence.previous.reference)}.`,
      action: "Review the paths to this page and the links that help readers reach Contact. Try them on similar pages.",
    };
  }
  const weak = item.rule === "weakEngagement";
  const median = evidence.medianPeerSessions;
  return {
    ...page,
    observation: `This page attracted ${weak ? "more" : "less"} traffic than comparable pages. Its engagement rate was ${gap} ${weak ? "lower" : "higher"}.`,
    evidence: `${number.format(subject.sessions)} sessions compared with a median of ${number.format(median)} per peer page. Engagement reached ${sample(subject)} here versus ${sample(reference)} across peers.`,
    action: weak ? "Check whether the title and opening deliver what the incoming links promise."
      : "Link to this page from related work or give it a more prominent position in its listing.",
  };
}

function InsightEmptyState({ status }: Pick<Report, "status">) {
  const messages = {
    all_time: ["Choose a comparison period", "Select the last 7, 30 or 90 days to compare two periods of equal length."],
    uncertain_only: ["Choose a different audience", "Select Likely human or Likely human + uncertain. Uncertain sessions alone cannot support recommendations."],
    no_tracking: ["Waiting for the first session", "Insights will appear here once the site has enough recorded visits to compare."],
    insufficient_history: ["Gathering evidence", "Tracking started too recently to cover both periods. Try a shorter date range."],
    small_sample: ["Gathering evidence", "There aren’t enough sessions yet to identify reliable opportunities."],
    measurement_change: ["Tracking methods differ", "Both periods need the same current tracking rules. Try a shorter date range."],
    unverified_coverage: ["Incomplete tracking coverage", "Some days have no recorded sessions. We can’t tell whether traffic was quiet or tracking stopped."],
    reviewed: ["No significant opportunities identified", "No finding met the evidence thresholds for this audience and period. Individual pages and sources may still need more data."],
  };
  const [title, description] = messages[status?.reason ?? "reviewed"];
  const counts = status && "recent" in status && (status.reason === "small_sample" || status.reason === "insufficient_history");
  return <EmptyState variant="inline" headingLevel="h3" className={styles.empty}
    reason={status ? "nothing-yet" : "no-results"} title={title} description={description} announce
    action={counts && <dl className={styles.progress}>
      {[["Current period", status.recent], ["Previous period", status.prior]].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{Number(value) < minimumSample
          ? `${value} of ${minimumSample} sessions` : `${number.format(Number(value))} sessions`}</dd></div>)}
    </dl>} />;
}

export function ActionableInsights({ report, audience, period, reporting }: {
  report: Report; audience: string; period: string; reporting: readonly ExtensionReporting[];
}) {
  const { findings, status } = report;
  const { types } = reportingLabels(reporting);
  function row(item: Findings[number]) {
    const copy = describe(item, types);
    return <article key={item.key} className={styles.row}>
      <div>
        <span className={styles.label}>{copy.category}</span>
        <h3>{copy.title}</h3>
        <p>{copy.observation}</p>
      </div>
      <div><h4>Evidence</h4><p>{copy.evidence}</p></div>
      <div><h4>Suggested action</h4><p>{copy.action}</p>
        <a href={copy.href}>{copy.link} <span aria-hidden="true">→</span></a>
      </div>
    </article>;
  }
  return <section className={`${shared.card} ${styles.panel}`} aria-labelledby="actionable-insights">
    <header className={shared.header}>
      <h2 id="actionable-insights">Actionable insights</h2>
      <p>{audience} · {period}</p>
    </header>
    <div className={styles.body}>
      {!findings.length && <InsightEmptyState status={status} />}
      {findings.slice(0, 3).map(row)}
      {findings.length > 3 && <Breakdown title={`Show ${findings.length - 3} more`}>
        {findings.slice(3).map(row)}
      </Breakdown>}
      <CountingDetails>
        <p><strong>Priority.</strong> Rising drop-off comes first, followed by repeated enquiry contributions, engagement gaps and traffic sources. Larger percentage-point gaps rank first within each group.</p>
        <p><strong>Evidence.</strong> Each group needs 20 sessions and a reliable tracking history. Peer and source comparisons need 40 other sessions. We hide differences when the estimated ranges overlap.</p>
        <p><strong>Comparisons.</strong> Pages are compared with others of the same type and access level. Sources are compared with the remaining eligible traffic. Drop-off uses completed sessions in consecutive periods of equal length.</p>
        <p><strong>Interpretation.</strong> The same session can contribute to several findings. These patterns suggest what to investigate. They cannot tell you why someone left or whether they contacted you elsewhere.</p>
      </CountingDetails>
    </div>
  </section>;
}
