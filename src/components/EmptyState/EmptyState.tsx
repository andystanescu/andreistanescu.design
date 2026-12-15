import type { CSSProperties, ReactNode } from "react";
import styles from "./EmptyState.module.css";

type EmptyStateReason = "no-results" | "nothing-yet" | "error";
type EmptyStateProps = {
  title: string;
  description?: string;
  reason?: EmptyStateReason;
  variant?: "section" | "inline";
  context?: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
  headingLevel?: "h2" | "h3" | "h4";
  announce?: boolean;
  showIcon?: boolean;
  className?: string;
};

/** Replaces an empty collection or filtered result in place. */
export function EmptyState({ title, description, reason = "nothing-yet", variant = "section", context, action, secondaryAction, headingLevel: Heading = "h2", announce = false, showIcon = true, className = "" }: EmptyStateProps) {
  const iconName = reason === "no-results" ? "search" : reason === "error" ? "warning" : "layers";
  const icon = `/assets/lattice/empty-${variant === "inline" ? "inline-" : ""}${iconName}.svg`;
  return <section className={`${styles.empty} ${styles[variant]} ${className}`.trim()} role={announce ? "status" : undefined}>
    {showIcon && <span className={styles.iconBox} aria-hidden="true"><span className={styles.icon} style={{ "--empty-icon": `url("${icon}")` } as CSSProperties} /></span>}
    <div className={styles.text}><Heading className={styles.title}>{title}</Heading>{description && <p className={styles.description}>{description}</p>}</div>
    {variant === "section" && reason === "no-results" && context && <p className={styles.context}>{context}</p>}
    {(action || (variant === "section" && secondaryAction)) && <div className={styles.actions}>{action}{variant === "section" && secondaryAction}</div>}
  </section>;
}
