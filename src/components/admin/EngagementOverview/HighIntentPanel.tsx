import { Trend, type TotalTrend } from "./Trend";
import { highIntentRules, type readHighIntent } from "@/lib/highIntent";
import styles from "./EngagementOverview.module.css";

const percent = new Intl.NumberFormat("en-GB", { style: "percent", maximumFractionDigits: 1 });

export function rate(value: number | null) {
  if (value === null) return "—";
  if (value > 0 && value < 0.001) return "<0.1%";
  if (value < 1 && value > 0.999) return ">99.9%";
  return percent.format(value);
}

export function HighIntentPanel({ trend, data, period, audience }: {
  trend?: TotalTrend;
  data: ReturnType<typeof readHighIntent>;
  period: string;
  audience: string;
}) {
  const { contactSeconds, studySeconds, distinctStudies } = highIntentRules;
  const excluded = data.sessions - data.eligible;
  const fields = ["highIntent", "highIntentRate", "enquiryRateAfterIntent", "served", "considered", "compared", "unlocked"] as const;
  const metrics = [
    ["High-intent sessions", data.highIntent.toLocaleString(), "Each session counts once, even with multiple signals."],
    ["Qualification rate", rate(data.highIntentRate), `${data.highIntent} of ${data.eligible} eligible sessions qualified.`],
    ["Subsequent enquiry rate", rate(data.enquiryRateAfterIntent), data.highIntent
      ? `${data.convertedAfterIntent} of ${data.highIntent} high-intent sessions led to an accepted enquiry.`
      : "No high-intent sessions in this period."],
    ["CV served", data.cvServed.toLocaleString(), "A standard or personalised PDF was served."],
    ["Contact considered", data.contactConsidered.toLocaleString(), `At least ${contactSeconds}s active on Contact after a contact link click.`],
    ["Work compared", data.workCompared.toLocaleString(), `At least ${studySeconds}s active on each of ${distinctStudies} different case studies.`],
    ["Case study unlocked", data.unlocked.toLocaleString(), "A private case study accepted a password during this session. Remembered access is excluded."],
  ];
  return <section className={`${styles.card} ${styles.intentPanel}`} aria-labelledby="high-intent">
    <header className={styles.header}>
      <h2 id="high-intent">Professional interest</h2>
      <p>{audience} · {period}</p>
    </header>
    <div className={styles.intentGrid}>
      {metrics.map(([label, value, detail], index) => (
        <div className={styles.cell} key={label}>
          <div className={styles.cellTop}>
            <div className={styles.labelGroup}><h3>{label}</h3></div>
            <strong className={styles.value}>{value}</strong>
          </div>
          <Trend data={trend} field={fields[index]} />
          <p className={styles.extra}>{detail}</p>
        </div>
      ))}
    </div>
    <p className={styles.sampleNote}>
      Any one signal qualifies a session. Only activity before the first accepted enquiry counts.
      {excluded > 0 && ` Excluded ${excluded} older session${excluded === 1 ? "" : "s"} with limited tracking.`}
      {data.highIntentRate === null && " Qualification rate needs 20 eligible sessions."}
      {data.enquiryRateAfterIntent === null && " Subsequent enquiry rate needs 20 high-intent sessions."}
    </p>
  </section>;
}
