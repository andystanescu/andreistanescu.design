import Link from "next/link";
import { ContentCardAction } from "@/components/ContentCardAction/ContentCardAction";
import { ThumbnailMotion } from "@/components/work/ThumbnailMotion/ThumbnailMotion";
import { ContentCardMedia } from "@/components/ContentCardMedia/ContentCardMedia";
import styles from "./ArticleCard.module.css";

type ArticleCardProps = {
  slug: string;
  title: string;
  excerpt: string;
  thumbnail?: string;
  heroCode?: string;
  className?: string;
  variant?: "default" | "caseStudy";
  category?: string;
  meta?: string;
  showThumbnail?: boolean;
  /** Keep illustrative examples from navigating to a placeholder article. */
  previewOnly?: boolean;
};

// Resting/hover states per Figma (node 157:203) — thumbnail, title,
// excerpt, "Read article" link. Used for an insight article's "More
// articles" grid; kept separate from the homepage's larger featured-card
// layout (LatestInsights), which has its own hover treatment.
export function ArticleCard({ slug, title, excerpt, thumbnail, heroCode, className, variant = "default", category = "", meta = "", showThumbnail = true, previewOnly = false }: ArticleCardProps) {
  const isCaseStudy = variant === "caseStudy";
  return (
    <Link href={previewOnly ? "#" : `${isCaseStudy ? "/work" : "/insights"}/${slug}`} className={`${styles.card} ${isCaseStudy ? styles.caseStudy : ""}${className ? ` ${className}` : ""}`}>
      {showThumbnail && <ContentCardMedia className={styles.thumb} image={thumbnail}>{isCaseStudy && <ThumbnailMotion code={heroCode} />}</ContentCardMedia>}
      <div className={styles.body}>
        {(category || meta) && <div className={styles.meta}><span>{category}</span>{meta && <span className={styles.metaSecondary}>{meta}</span>}</div>}
        <h3 className={`heading-03 ${styles.title}`}>{title}</h3>
        <p className="body-small" style={{ color: "var(--text-secondary)" }}>
          {excerpt}
        </p>
        <ContentCardAction className={styles.link} label={isCaseStudy ? "View case study" : "Read article"} arrowSize={14} />
      </div>
    </Link>
  );
}
