import type { ReactNode } from "react";
import styles from "./CountingDetails.module.css";

export function CountingDetails({ children }: { children: ReactNode }) {
  return (
    <details className={styles.countingDetails}>
      <summary>How this is counted <span className={styles.disclosureIcon} aria-hidden="true" /></summary>
      <div className={styles.countingContent}>{children}</div>
    </details>
  );
}
