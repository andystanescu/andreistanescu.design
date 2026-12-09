"use client";

import { useState, type CSSProperties } from "react";
import styles from "./BeforeAfterComparison.module.css";

type ComparisonImage = { src: string; alt?: string };

export function BeforeAfterComparison({ before, after }: { before: ComparisonImage; after: ComparisonImage }) {
  const [position, setPosition] = useState(50);
  return (
    <figure className={styles.comparison} aria-label="Before and after comparison">
      <div className={styles.slider} style={{ "--comparison-position": `${position}%` } as CSSProperties}>
        {/* User-managed images retain their proportions within the same canvas. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.image} src={before.src} alt={before.alt || "Before"} />
        <div className={styles.afterLayer}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.image} src={after.src} alt={after.alt || "After"} />
        </div>
        <span className={`${styles.sliderLabel} ${styles.beforeLabel}`} aria-hidden="true">Before</span>
        <span className={`${styles.sliderLabel} ${styles.afterLabel}`} aria-hidden="true">After</span>
        <span className={styles.divider} aria-hidden="true"><span className={styles.handle}>‹ <span>›</span></span></span>
        <input className={styles.range} type="range" min="0" max="100" value={position} onChange={(event) => setPosition(Number(event.target.value))} aria-label="Compare before and after images" aria-valuetext={`${position}% before, ${100 - position}% after`} />
      </div>
      <div className={styles.mobilePanels}>
      <div className={styles.panel}>
        <span>Before</span>
        {/* User-managed uploads are served by the application's upload route. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={before.src} alt={before.alt || "Before"} />
      </div>
      <div className={styles.panel}>
        <span>After</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={after.src} alt={after.alt || "After"} />
      </div>
      </div>
    </figure>
  );
}
