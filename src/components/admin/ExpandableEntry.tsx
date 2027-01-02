"use client";

import { useState, type ReactNode } from "react";
import { AdminIcon } from "./AdminIcon/AdminIcon";
import styles from "@/app/admin/(dashboard)/admin.module.css";
import local from "@/app/admin/(dashboard)/testimonials/testimonials.module.css";

type Props = {
  label: string;
  heading?: string;
  excerpt: string;
  actions: ReactNode;
  initiallyOpen?: boolean;
  keepMounted?: boolean;
  children: (close: () => void) => ReactNode;
};

export function ExpandableEntry({ label, heading, excerpt, actions, children, initiallyOpen = false, keepMounted = false }: Props) {
  const [open, setOpen] = useState(initiallyOpen);
  const toggle = () => setOpen(value => !value);
  return <div className={local.row}>
    <div className={local.rowHeader}>
      <button className={local.expand} type="button" aria-expanded={open} onClick={toggle}>
        <span className={styles.listItemMeta}>
          {heading && <span className="body-default">{heading}</span>}
          <span className={`body-small ${local.excerpt}`}>{excerpt}</span>
        </span>
      </button>
      <div className={`${styles.listItemActions} ${styles.serviceCategoryActions}`}>
        {actions}
        <button type="button" onClick={toggle} aria-expanded={open} aria-label={`${open ? "Collapse" : "Edit"} ${label}`}><AdminIcon name={open ? "action-minus" : "action-plus"} /></button>
      </div>
    </div>
    {(open || keepMounted) && <div className={local.edit} hidden={!open} onInvalidCapture={() => setOpen(true)}>
      {children(() => setOpen(false))}
    </div>}
  </div>;
}
