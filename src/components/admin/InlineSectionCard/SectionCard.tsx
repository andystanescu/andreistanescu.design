import type { ReactNode } from "react";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import styles from "./InlineSectionCard.module.css";

/** Shared disclosure used by the homepage, About and contact editors. */
export function SectionCard({ label, fixed = false, hidden = false, actions, reorder, collapsible = true, children }: { label: string; fixed?: boolean; hidden?: boolean; actions?: ReactNode; reorder?: ReactNode; collapsible?: boolean; children?: ReactNode }) {
  const heading = <span><strong className="body-default">{label}</strong>{fixed && <small>fixed position</small>}{hidden && <small className={styles.hidden}>hidden from site</small>}</span>;
  const controls = <span className={styles.summaryActions}>{actions}{reorder}{collapsible && <span className={styles.expandIcon} aria-hidden="true"><AdminIcon name="action-plus" className={styles.expandPlus} /><AdminIcon name="action-minus" className={styles.expandMinus} /></span>}</span>;
  return <div className={styles.card}>{collapsible
    ? <details className={styles.details}><summary className={styles.summary}>{heading}{controls}</summary>{children}</details>
    : <div className={styles.summary}>{heading}{controls}</div>}
  </div>;
}
