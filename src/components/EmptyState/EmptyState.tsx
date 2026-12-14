import type { ReactNode } from "react";
import styles from "./EmptyState.module.css";

export function EmptyState({ eyebrow = "Nothing to show", title, description, action, subtitleBelowTitle = false }: { eyebrow?: string; title: string; description?: string; action?: ReactNode; subtitleBelowTitle?: boolean }) {
  return <section className={styles.empty} role="status">
    {!subtitleBelowTitle && <span className={styles.eyebrow}>{eyebrow}</span>}
    <h2 className={styles.title}>{title}</h2>
    {subtitleBelowTitle && <span className={styles.subtitle}>{eyebrow}</span>}
    {description && <p>{description}</p>}
    {action && <div className={styles.action}>{action}</div>}
  </section>;
}
