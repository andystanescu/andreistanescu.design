import Link from "next/link";
import { ArrowIcon } from "@/components/Icon/ArrowIcon";
import styles from "./RelatedInsightCard.module.css";

type Props = { slug: string; title: string; contentType: "article" | "case_study"; minutes: number; thumbnail?: string; preview?: boolean };

/** Shared presentation; the editor preview is deliberately non-navigable. */
export function RelatedInsightCardView({ slug, title, contentType, minutes, thumbnail, preview = false }: Props) {
  const label = contentType === "case_study" ? "Case study" : "Article";
  const href = contentType === "case_study" ? `/work/${encodeURIComponent(slug)}` : `/insights/${encodeURIComponent(slug)}`;
  const contents = <>
    <div className={styles.thumbnail} style={thumbnail ? { backgroundImage: `url(${thumbnail})` } : undefined} aria-hidden="true" />
    <div className={styles.copy}><span className={styles.eyebrow}>Related reading</span><h3>{title}</h3><div className={styles.meta}><span>{label} · {minutes} min read</span><strong>{contentType === "case_study" ? "View case study" : "Read article"} <ArrowIcon size={14} /></strong></div></div>
  </>;
  return preview ? <div className={`${styles.card} ${styles.preview}`}>{contents}</div> : <Link href={href} className={styles.card} data-related-reading>{contents}</Link>;
}
