import type { ReactNode } from "react";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import styles from "./InlineSectionCard.module.css";

/** Shared disclosure used by the homepage, About and contact editors. */
export function SectionCard({ label, fixed = false, hidden = false, reorder, children }: { label: string; fixed?: boolean; hidden?: boolean; reorder?: ReactNode; children: ReactNode }) {
  return <div className={styles.card}><details className={styles.details}><summary className={styles.summary}>
    <span><strong className="body-default">{label}</strong>{fixed && <small>fixed position</small>}{hidden && <small className={styles.hidden}>hidden from site</small>}</span>
    <span className={styles.summaryActions}>{reorder}<span className={styles.expandIcon} aria-hidden="true"><AdminIcon name="action-plus" className={styles.expandPlus} /><AdminIcon name="action-minus" className={styles.expandMinus} /></span></span>
  </summary>{children}</details></div>;
}
