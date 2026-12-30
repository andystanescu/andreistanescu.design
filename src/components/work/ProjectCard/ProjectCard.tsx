import Link from "next/link";
import { ContentCardAction } from "@/components/ContentCardAction/ContentCardAction";
import { ThumbnailMotion } from "@/components/work/ThumbnailMotion/ThumbnailMotion";
import { ContentCardMedia } from "@/components/ContentCardMedia/ContentCardMedia";
import styles from "./ProjectCard.module.css";

type ProjectCardProps = {
  slug: string;
  title: string;
  description: string;
  thumbnail?: string;
  heroCode?: string;
  category?: string;
  index: number;
  year?: string;
  inProgress?: boolean;
  protectedStudy?: boolean;
  featured?: boolean;
  mediaTreatment?: "standard" | "feature";
  headingLevel?: "h2" | "h3";
  className?: string;
};

export function ProjectCard({ slug, title, description, thumbnail, heroCode, category = "Case study", index, year, inProgress = false, protectedStudy = false, featured = false, mediaTreatment = featured ? "feature" : "standard", headingLevel = "h3", className = "" }: ProjectCardProps) {
  const Heading = headingLevel;
  const statuses = [inProgress ? "In progress" : "", protectedStudy ? "Password required" : ""].filter(Boolean);
  return (
    <Link className={`${styles.card} ${featured ? styles.featured : ""} ${className}`} href={`/work/${encodeURIComponent(slug)}`} data-scroll-group data-project-card>
      <p className={`label-eyebrow ${styles.kicker}`}>{category || "Case study"} / {String(index).padStart(2, "0")}</p>
      <Heading className={`${featured ? "heading-01" : "heading-03"} ${styles.title}`}>{title}</Heading>
      <p className={`body-small ${styles.description}`} data-project-description>{description}</p>
      <ContentCardMedia className={`${styles.media} ${mediaTreatment === "feature" ? styles.featureMedia : styles.standardMedia}`} image={thumbnail}><ThumbnailMotion code={heroCode} /></ContentCardMedia>
      {(year || statuses.length > 0) && <div className={styles.metadata}>{year && <span>{year}</span>}{statuses.map((status) => <span key={status}>{status}</span>)}</div>}
      <ContentCardAction className={styles.action} label="View case study" arrowSize={16} />
    </Link>
  );
}
