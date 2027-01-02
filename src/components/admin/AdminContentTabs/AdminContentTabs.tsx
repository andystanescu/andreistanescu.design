"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import styles from "./AdminContentTabs.module.css";
import shared from "../AdminTabs/TabStyles.module.css";

export type AdminContentTab = { id: string; label: string; content: ReactNode };

export function AdminContentTabs({ tabs, initialTab, header }: { tabs: AdminContentTab[]; initialTab?: string; header?: ReactNode }) {
  const idPrefix = useId();
  const [active, setActive] = useState(() => tabs.some((tab) => tab.id === initialTab) ? initialTab! : tabs[0]?.id || "");
  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else return;

    event.preventDefault();
    setActive(tabs[nextIndex].id);
    event.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]
      ?.focus();
  }

  return (
    <div className={styles.wrapper}>
      <div className={header ? styles.stickyHeader : styles.tabsContainer}>
      {header}
      <div className={`${styles.tabs} ${header ? styles.headerTabs : ""}`} role="tablist" aria-label="Content editor sections">
        {tabs.map((tab, index) => (
          <button key={tab.id} id={`${idPrefix}-tab-${tab.id}`} type="button" role="tab" tabIndex={active === tab.id ? 0 : -1} aria-selected={active === tab.id} aria-controls={`${idPrefix}-panel-${tab.id}`} className={`${shared.tab} ${active === tab.id ? `${shared.active} ${styles.active}` : styles.tab}`} onKeyDown={(event) => handleTabKeyDown(event, index)} onClick={() => setActive(tab.id)}>
            {tab.label}
          </button>
        ))}
      </div>
      </div>
      {tabs.map((tab) => <section key={tab.id} id={`${idPrefix}-panel-${tab.id}`} role="tabpanel" onInvalidCapture={event => {
        const field = event.target;
        if (!(field instanceof HTMLElement) || !field.closest("[hidden]")) return;
        event.preventDefault();
        if (field.closest("form")?.querySelector(":invalid") === field) {
          setActive(tab.id);
          requestAnimationFrame(() => {
            field.focus();
            if ("reportValidity" in field && typeof field.reportValidity === "function") field.reportValidity();
          });
        }
      }} hidden={active !== tab.id} aria-labelledby={`${idPrefix}-tab-${tab.id}`}>{tab.content}</section>)}
    </div>
  );
}
