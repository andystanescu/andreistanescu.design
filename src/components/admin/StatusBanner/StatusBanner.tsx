"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import styles from "./StatusBanner.module.css";

type Tone = "error" | "warning" | "info" | "success";
export function StatusBanner({ tone, title, children, action, focus = false }: { tone: Tone; title?: string; children?: ReactNode; action?: ReactNode; focus?: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  const banner = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focus) banner.current?.focus(); }, [focus]);
  if (dismissed) return null;
  return <div ref={banner} tabIndex={focus ? -1 : undefined} role={tone === "error" || tone === "warning" ? "alert" : "status"} className={`${styles.banner} ${styles[tone]}`}>
    <span className={styles.icon} aria-hidden="true" />
    <div className={styles.content}>{title && <p className={styles.title}>{title}</p>}{children && <div className={styles.message}>{children}</div>}{action && <div className={styles.action}>{action}</div>}</div>
    {(tone === "success" || tone === "info") && <button className={styles.dismiss} type="button" aria-label="Dismiss notification" onClick={() => setDismissed(true)}><AdminIcon name="action-close" /></button>}
  </div>;
}
