import { Trend, type TotalTrend } from "./Trend";
import type { readCvMetrics } from "@/lib/cvMetrics";
import { CountingDetails } from "./CountingDetails";
import shared from "./EngagementOverview.module.css";
import styles from "./CvActivity.module.css";

type Activity = ReturnType<typeof readCvMetrics>;
type Row = Activity["totals"];

const stages = [
  { key: "cv_select", label: "Selections" },
  { key: "cv_preview", label: "CV previews", base: "cv_select", unit: "selections" },
  { key: "cv_pdf_preview", label: "PDF previews", base: "cv_preview", unit: "CV previews" },
  { key: "download", label: "PDFs served", base: "cv_pdf_preview", unit: "PDF previews" },
  { key: "cv_redirect", label: "External redirects", base: "cv_select", unit: "selections" },
] as const;

function percentage(value: number, base: number, unit: string) {
  return base ? Math.round(value / base * 100) + "% of " + unit : "No " + unit;
}

function VersionRow({ row, total }: { row: Row; total?: Row }) {
  return <tr>
    <th scope="row">{row.name}
      {total && <small>{total.cv_select ? percentage(row.cv_select, total.cv_select, "all selections") : "No selections"}</small>}
    </th>
    {stages.map(stage => <td key={stage.key} data-label={stage.label}>
      {row[stage.key].toLocaleString()}
      {"base" in stage && <small>{percentage(row[stage.key], row[stage.base], stage.unit)}</small>}
    </td>)}
  </tr>;
}

export function CvActivity({ trend, data: { rows, totals, unlinked }, period }: { trend?: TotalTrend; data: Activity; period: string }) {
  const largest = Math.max(...stages.filter(stage => stage.key !== "cv_redirect").map(stage => totals[stage.key]));
  return <section className={`${shared.card} ${styles.panel}`} aria-labelledby="cv-activity">
    <header className={shared.header}>
      <div><h2 id="cv-activity">CV activity</h2><p>From choosing a CV version to getting the PDF</p></div>
      <p>{period} · all versions</p>
    </header>
    <div className={styles.strip}>
      {stages.map(stage => <div key={stage.key} className={styles.metric}>
        <h3>{stage.label}</h3>
        <strong className={shared.value}>{totals[stage.key].toLocaleString()}</strong>
        {stage.key !== "cv_redirect" && <div className={shared.track} aria-hidden="true">
          <span style={{ width: (largest ? totals[stage.key] / largest * 100 : 0) + "%" }} />
        </div>}
        {stage.key === "download" && <Trend data={trend} field="cvDownloads" actual={totals.download} />}
        <p className={shared.extra}>{"base" in stage
          ? percentage(totals[stage.key], totals[stage.base], stage.unit)
          : "CV version choices"}</p>
      </div>)}
    </div>
    <table className={styles.table} aria-label="CV activity by version">
      <thead><tr><th scope="col">Version</th>{stages.map(stage =>
        <th key={stage.key} scope="col">{stage.key === "cv_redirect" ? "Redirects" : stage.label}</th>)}</tr></thead>
      <tbody>{rows.map(row => <VersionRow key={row.id} row={row} total={totals} />)}</tbody>
      <tfoot><VersionRow row={totals} /></tfoot>
    </table>
    <div className={styles.details}>
      <CountingDetails>
        <p><strong>Activity.</strong> Each action counts, including repeats. Signed-in admin activity is excluded. Bars compare action totals with the largest of the four stages.</p>
        <p><strong>Selections and previews.</strong> Selections count changes in either purpose menu. CV previews count visible CV page loads. PDF previews count openings of the PDF panel.</p>
        <p><strong>Percentages.</strong> These compare action counts. Direct visits and repeated actions can produce rates above 100%. When the earlier step has no activity, its percentage is unavailable.</p>
        <p><strong>Downloads.</strong> PDFs served count successful responses. Redirects count visits sent to another site. Neither confirms a saved file.</p>
        <p><strong>Coverage.</strong> The table excludes {unlinked.toLocaleString()} CV actions without a session link in this period. Older download records can include redirects.</p>
      </CountingDetails>
    </div>
  </section>;
}
