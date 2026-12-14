"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./HeroCaseStudies.module.css";

export type HeroStudy = { slug: string; title: string; description: string; tags: string; image: string };

export function HeroCaseStudies({ studies }: { studies: HeroStudy[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (studies.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % studies.length), 6000);
    return () => window.clearInterval(timer);
  }, [studies.length]);
  const featured = studies[0];
  const current = studies[index % studies.length];
  if (!featured || !current) return <div className={styles.empty} data-hero-empty aria-label="No published case studies" />;
  return <>
    <div className={styles.showcase} data-hero-showcase>
      <div className={styles.showcaseImage}>{featured.image && <img src={featured.image} alt="" />}<span>{featured.tags}</span></div>
      <div className={styles.showcaseCopy}><p className="label-eyebrow">Featured case study</p><h2 className="heading-01">{featured.title}</h2><p>{featured.description}</p><Link href={`/work/${encodeURIComponent(featured.slug)}`}>Read case study <span aria-hidden="true">→</span></Link></div>
    </div>
    <div className={styles.gallery} data-hero-gallery>
      {current.image && <img className={styles.galleryImage} src={current.image} alt="" />}
      <div className={styles.caption}><Link href={`/work/${encodeURIComponent(current.slug)}`}>{current.title}</Link>{studies.length > 1 && <div className={styles.controls}><button type="button" aria-label="Previous case study" onClick={() => setIndex((index - 1 + studies.length) % studies.length)}><span className={styles.chevronLeft} aria-hidden="true" /></button><span aria-live="polite">{String(index + 1).padStart(2, "0")} / {String(studies.length).padStart(2, "0")}</span><button type="button" aria-label="Next case study" onClick={() => setIndex((index + 1) % studies.length)}><span className={styles.chevronRight} aria-hidden="true" /></button></div>}</div>
    </div>
  </>;
}
