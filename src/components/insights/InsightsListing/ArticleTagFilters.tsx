"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./InsightsListing.module.css";

export function ArticleTagFilters({ tags, selected, onSelect }: { tags: string[]; selected: string; onSelect: (tag: string) => void }) {
  const [promoted, setPromoted] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(0);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const overflowButton = useRef<HTMLButtonElement>(null);
  const ordered = promoted && tags.includes(promoted) ? [promoted, ...tags.filter((tag) => tag !== promoted)] : tags;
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
  return <div className={styles.tagBar} ref={root} aria-label="Filter articles by tag" data-scroll-group>
    <div className={styles.tagMeasurements} ref={measure} aria-hidden="true"><span className={styles.filter}>All</span><span className={`${styles.filter} ${styles.moreButton}`}>⋯</span>{ordered.map((tag) => <span key={tag} className={styles.filter}>{tag}</span>)}</div>
    <button type="button" aria-pressed={selected === "All"} className={selected === "All" ? styles.filterActive : styles.filter} onClick={() => onSelect("All")}>All</button>
    {visible.map((tag) => <button key={tag} type="button" aria-pressed={selected === tag} className={`${selected === tag ? styles.filterActive : styles.filter} ${styles.visibleTag}`} onClick={() => onSelect(tag)}>{tag}</button>)}
    {remaining.length > 0 && <div className={styles.moreWrap}>
      <button ref={overflowButton} type="button" className={`${styles.filter} ${styles.moreButton}`} aria-label="More article tags" aria-expanded={open} aria-controls="article-overflow-tags" onClick={() => setOpen(!open)}>⋯</button>
      {open && <div id="article-overflow-tags" className={styles.moreMenu} aria-label="More article tags">{remaining.map((tag) => <button key={tag} type="button" aria-pressed={selected === tag} onClick={() => { setPromoted(tag); setOpen(false); onSelect(tag); }}>{tag}</button>)}</div>}
    </div>}
  </div>;
}
