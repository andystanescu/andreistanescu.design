import type { ReactNode } from "react";
import styles from "./CvActivity.module.css";
import disclosure from "./CountingDetails.module.css";

export function Breakdown({ title, children }: { title: string; children: ReactNode }) {
  return <details className={disclosure.countingDetails}>
    <summary>{title}<span className={disclosure.disclosureIcon} aria-hidden="true" /></summary>
    {children}
  </details>;
}

export type Row = [string, ...ReactNode[]];

export function ReportTable({ title, headings, rows, total }: {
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
