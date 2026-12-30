"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { FilterPill } from "./FilterPill";
import styles from "./FilterPill.module.css";
import filterStyles from "./FilterPill.module.css";

export function FilterBar({ options, selected, onSelect, label, moreLabel }: { options: Array<{ value: string; label: string }>; selected: string | string[] | null; onSelect: (value: string | null) => void; label: string; moreLabel: string }) {
  const multiple = Array.isArray(selected);
  const isSelected = (value: string) => Array.isArray(selected) ? selected.includes(value) : selected === value;
  const menuId = useId();
  const [promoted, setPromoted] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(0);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const overflowButton = useRef<HTMLButtonElement>(null);
  const promotedOption = options.find((option) => option.value === promoted);
  const ordered = promotedOption ? [promotedOption, ...options.filter((option) => option.value !== promoted)] : options;
  const orderKey = JSON.stringify(ordered);

  useLayoutEffect(() => {
    const container = root.current;
    const measurements = measure.current;
    if (!container || !measurements) return;
    const update = () => {
      const nodes = [...measurements.children] as HTMLElement[];
      const all = nodes[0];
      const more = nodes[1];
      if (!all || !more) return;
      const gap = parseFloat(getComputedStyle(measurements).gap) || 0;
      const width = container.clientWidth;
      const tagWidths = nodes.slice(2).map((node) => node.getBoundingClientRect().width);
      const allWidth = all.getBoundingClientRect().width;
      const total = allWidth + tagWidths.reduce((sum, item) => sum + item + gap, 0);
      if (total <= width) { setVisibleCount(tagWidths.length); return; }
      let used = allWidth + gap + more.getBoundingClientRect().width;
      let count = 0;
      for (const tagWidth of tagWidths) {
        if (used + gap + tagWidth > width && count > 0) break;
        if (used + gap + tagWidth > width && !promoted) break;
        used += gap + Math.min(tagWidth, Math.max(0, width - used - gap));
        count++;
      }
      setVisibleCount(count);
    };
    const observer = new ResizeObserver(update);
    observer.observe(container);
    observer.observe(measurements);
    document.fonts?.ready.then(update).catch(() => {});
    update();
    return () => observer.disconnect();
  }, [orderKey, promoted]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: globalThis.PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); overflowButton.current?.focus(); } };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", dismiss); document.removeEventListener("keydown", escape); };
  }, [open]);

  const visible = ordered.slice(0, visibleCount);
  const remaining = ordered.slice(visibleCount);
  return <div className={styles.tagBar} ref={root} role="group" aria-label={label} data-scroll-group>
    <div className={styles.measurementClip}><div className={styles.tagMeasurements} ref={measure} aria-hidden="true"><span className={filterStyles.filter}>All</span><span className={`${filterStyles.filter} ${styles.moreButton}`}>⋯</span>{ordered.map((tag) => <span key={tag.value} className={filterStyles.filter}>{tag.label}</span>)}</div></div>
    <FilterPill selected={multiple ? selected.length === 0 : selected === null} onClick={() => onSelect(null)}>All</FilterPill>
    {visible.map((tag) => <FilterPill key={tag.value} selected={isSelected(tag.value)} className={styles.visibleTag} onClick={() => onSelect(tag.value)}>{tag.label}</FilterPill>)}
    {remaining.length > 0 && <div className={styles.moreWrap}>
      <FilterPill ref={overflowButton} selected={multiple && remaining.some(tag => isSelected(tag.value)) ? true : undefined} className={styles.moreButton} aria-label={moreLabel} aria-expanded={open} aria-controls={menuId} onClick={() => setOpen(!open)}>⋯</FilterPill>
      {open && <div id={menuId} className={styles.moreMenu} aria-label={moreLabel}>{remaining.map((tag) => <button key={tag.value} type="button" aria-pressed={isSelected(tag.value)} onClick={() => { setPromoted(tag.value); setOpen(false); overflowButton.current?.focus(); onSelect(tag.value); }}>{tag.label}</button>)}</div>}
    </div>}
  </div>;
}
