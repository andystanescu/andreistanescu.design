import Link from "next/link";
import { signalNames } from "@/lib/highIntent";
import type { readIntentEnquiryRates } from "@/lib/intentEnquiryRates";
import { intentLabels } from "../VisitorJourneys/VisitorJourneys";
import { rate } from "./HighIntentPanel";
import { Breakdown, ReportTable, type Row } from "./ReportTable";
import styles from "./EngagementOverview.module.css";

type Report = ReturnType<typeof readIntentEnquiryRates>;
type Comparison = Report["any"];
const findings: Record<Comparison["finding"], string> = {
  higher: "Consistently higher", lower: "Consistently lower",
  all_time: "Choose a fixed period", uncertain_only: "Uncertain audience only",
  insufficient_history: "Insufficient history", measurement_change: "Tracking changed",
  unverified_coverage: "Incomplete tracking", small_sample: "Too few sessions",
  few_enquiries: "Too few enquiries", small_difference: "Small difference",
  overlapping_intervals: "Inconclusive", not_repeated: "Not repeated",
  invalid_sample: "Invalid sample", active_sessions_in_sample: "Active sessions included",
};

function sample(group: Comparison["current"]["signal"]) {
  return <>{rate(group.rate)}<small>{group.enquiries} of {group.sessions}</small></>;
}

function comparison(label: string, result: Comparison): Row {
  return [label, sample(result.current.signal), sample(result.current.reference),
    result.previous ? rate(result.previous.signal.rate) : "—", findings[result.finding]];
}

function outcomes(label: string, group: Report["quality"]["total"]): Row {
  return [label, group.relevant, group.irrelevant, group.qualified, group.converted, group.unreviewed, group.unlinked];
}

export function IntentFindings({ report }: { report: Report }) {
  const { quality, rankedCombinations, combinations } = report;
  const label = (key: keyof typeof signalNames) => intentLabels[signalNames[key]];
  const name = (item: Report["combinations"][number]) => item.members.map(label).join(" + ");
  const observed = combinations.filter(item => item.current.signal.sessions > 0);
  const top = rankedCombinations[0];
  return <>
    <Breakdown title="Signal validation">
      <p className={styles.sampleNote}>Enquiry rates for completed sessions. A dash means the sample or tracking history is insufficient.</p>
      <ReportTable title="Subsequent enquiries by signal"
        headings={["Signal", "With signal", "Without signal", "Previous with signal", "Finding"]}
        rows={quality.signals.map(({ key }) => comparison(label(key), report.signals[key]))}
        total={comparison("Any high intent", report.any)} />
    </Breakdown>
    <Breakdown title="Signal combinations">
      <p className={styles.sampleNote}>{top
        ? `Largest repeated advantage · ${name(top)} · at least ${top.repeatedPoints.toFixed(1)} percentage points above other sessions across both periods.`
        : observed.length ? "No combination has a reliably higher enquiry rate across both periods."
          : "No completed sessions recorded two or more signals before an enquiry or the end of the visit."}</p>
      {observed.length > 0 && <ReportTable title="Enquiries by exact combination"
        headings={["Exact combination", "Matching", "Other sessions", "Previous matching", "Finding"]}
        rows={[...rankedCombinations, ...observed.filter(item => item.finding !== "higher")].map(item => comparison(name(item), item))} />}
    </Breakdown>
    <Breakdown title="Enquiry quality">
      <p className={styles.sampleNote}>First enquiries in completed sessions. Signal rows can overlap. <Link href="/admin/submissions">Review submissions →</Link></p>
      {report.any.current.signal.enquiries + report.any.current.reference.enquiries > 0
        ? <ReportTable title="Enquiry outcomes by signal"
          headings={["Signal", "Relevant", "Irrelevant", "Qualified", "Converted", "Unreviewed", "Unlinked"]}
          rows={[...quality.signals.map(({ key, counts }) => outcomes(label(key), counts)),
            outcomes("Any high intent", quality.any), outcomes("No high intent", quality.none)]}
          total={outcomes("All first enquiries", quality.total)} />
        : <p className={styles.sampleNote}>No completed sessions with an accepted enquiry in this selection.</p>}
    </Breakdown>
  </>;
}
