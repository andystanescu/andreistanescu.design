import Link from "next/link";
import { ArrowIcon } from "@/components/Icon/ArrowIcon";
import { ContentCardAction } from "@/components/ContentCardAction/ContentCardAction";
import styles from "./ArticleEditorialCard.module.css";

export type ArticleEditorialCardProps = {
  slug: string;
  title: string;
  excerpt: string;
  topic: string;
  date: string;
  author: string;
  authorImage?: string;
  minutes: number;
  image?: string;
  variant: "hero" | "cover" | "text" | "sectionLead";
  className?: string;
};

export function ArticleEditorialCard({ slug, title, excerpt, topic, date, author, authorImage, minutes, image, variant, className = "" }: ArticleEditorialCardProps) {
  const readTime = `${minutes} min read`;
  const kicker = <div className={styles.kicker}><span>{variant === "hero" ? "Latest · " : ""}{topic || "Insights"}</span>{date && <time>{date}</time>}</div>;
  const action = <ContentCardAction className={styles.action} label="Read article" arrowSize={variant === "hero" ? 20 : 16}><span className={styles.readTime}>· {readTime}</span></ContentCardAction>;
  const media = <div className={styles.media} style={image ? { backgroundImage: `url(${JSON.stringify(image)})` } : undefined} aria-hidden="true" />;
  return <Link href={`/insights/${slug}`} className={`${styles.card} ${styles[variant]} ${className}`} data-scroll-group>
    {variant === "hero" ? <>
      <div className={styles.heroBody}>{kicker}<div className={styles.heroRow}><h2 className={`display-large ${styles.title}`}>{title}</h2><div className={styles.heroDetails}><p className={`body-large ${styles.excerpt}`}>{excerpt}</p>{author && <p className={styles.byline}>{authorImage && <img src={authorImage} alt="" aria-hidden="true" />}<span>{author}</span></p>}{action}</div></div></div>
      {media}
    </> : variant === "cover" || variant === "sectionLead" ? <>
      {media}<div className={styles.coverBody}>{kicker}<h3 className={`heading-01 ${styles.title}`}>{title}</h3><p className={`body-default ${styles.excerpt}`}>{excerpt}</p>{action}</div>
    </> : <>
      <div className={styles.margin}>{date && <time>{date}</time>}<span>{readTime}</span></div>
      <div className={styles.textBody}>{kicker}<h3 className={`heading-02 ${styles.title}`}>{title}</h3><p className={`body-default ${styles.excerpt}`}>{excerpt}</p></div>
      <span className={styles.rowArrow}><ArrowIcon size={24} /></span>
    </>}
  </Link>;
}
