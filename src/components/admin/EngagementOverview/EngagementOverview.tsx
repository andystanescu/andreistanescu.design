import { Trend, type TotalTrend } from "./Trend";
import type { EngagementOverview as OverviewData, OverviewRange } from "@/lib/engagementOverview";
import { minimumSample } from "@/lib/comparisonRules";
import { overviewShare } from "@/lib/engagementOverview";
import styles from "./EngagementOverview.module.css";

type Metric = { label: string; value: number | null; detail: string; progress: number | null; field: "sessions" | "engaged" | "deep" | "enquiries" };

export function EngagementOverview({ data, range, trend }: { trend?: TotalTrend; data: OverviewData; range: OverviewRange }) {
  const { current, trackingStart } = data;
  const enoughSessions = current.sessions >= minimumSample;
  const engagedShare = overviewShare(current.engaged, current.sessions);
  const deepShare = overviewShare(current.deep, current.engaged);
  const tracked = Boolean(trackingStart);
  const metrics: Metric[] = [
    { label: "Visitor sessions", value: tracked ? current.sessions : null, detail: "Browser-tab sessions · selected audience", progress: tracked && current.sessions > 0 ? 100 : null, field: "sessions" },
    { label: "Meaningfully engaged", value: tracked ? current.engaged : null, detail: engagedShare === null ? "Share unavailable · fewer than 20 sessions" : `${engagedShare}% of selected sessions`, progress: engagedShare, field: "engaged" },
    { label: "Deep engagements", value: tracked ? current.deep : null, detail: deepShare === null ? "Share unavailable · fewer than 20 engaged sessions" : `${deepShare}% of engaged sessions`, progress: deepShare, field: "deep" },
    { label: "Contact enquiries", value: current.enquiries, detail: "Accepted forms linked to selected sessions", progress: null, field: "enquiries" },
  ];
  const period = range === "all" ? "All time" : `Last ${range.slice(0, -1)} days`;
  return <div className={styles.card}>
    <div className={styles.header}><h2 id="engagement-overview">Engagement overview</h2><p>{tracked ? `${current.pageViews.toLocaleString()} tracked page views in selected sessions started in this period` : "No engagement tracking data yet"} · {period}</p></div>
    <div className={styles.grid}>{metrics.map((metric) => {
      return <div className={styles.cell} key={metric.label}>
        <div className={styles.cellTop}><div className={styles.labelGroup}><h3>{metric.label}</h3><p className={styles.mobileDetail}>{metric.detail}</p></div><div className={styles.numberRow}><strong className={styles.value}>{metric.value === null ? "—" : metric.value.toLocaleString()}</strong></div></div>
        {metric.progress !== null && <div className={styles.track} role="progressbar" aria-label={metric.label === "Visitor sessions" ? "Baseline of selected sessions" : metric.detail} aria-valuemin={0} aria-valuemax={100} aria-valuenow={metric.progress}><span style={{ width: `${metric.progress}%` }} /></div>}
        <Trend data={trend} field={metric.field} actual={metric.value} />
        <p className={styles.desktopDetail}>{metric.detail}</p>
      </div>;
    })}</div>
    {tracked && enoughSessions && data.comparisonReason && range !== "all" && <p className={styles.sampleNote}>
      {data.comparisonReason === "measurement_change" ? "Tracking rules changed during these periods." :
        data.comparisonReason === "unverified_coverage" ? "Some days have no recorded sessions." :
        data.comparisonReason === "small_sample" ? "The previous period has fewer than 20 sessions." :
        "Tracking began after the comparison period started."} Changes are hidden.
    </p>}
    {tracked && !enoughSessions && <p className={styles.sampleNote}>Early data: percentages and comparisons are hidden until the sample is large enough.</p>}
  </div>;
}
