import type { ReactNode } from "react";
import styles from "./ContentEditorShell.module.css";

export function ContentEditorHeader({ eyebrow, title, actions, tabs }: { eyebrow: string; title: string; actions: ReactNode; tabs: ReactNode }) {
  return <header className={styles.editorHeader}><div className={styles.editorHeading}><p className={styles.editorEyebrow}>{eyebrow}</p><h1>{title}</h1></div><div className={styles.editorActions}>{actions}</div>{tabs}</header>;
}

export function ContentEditorLayout({ children }: { children: ReactNode }) { return <div className={styles.editorLayout}>{children}</div>; }
export function ContentEditorMain({ children }: { children: ReactNode }) { return <div className={styles.editorMain}>{children}</div>; }
export function ContentEditorSidebar({ label, children }: { label: string; children: ReactNode }) { return <aside className={styles.sidePanels} aria-label={label}>{children}</aside>; }
