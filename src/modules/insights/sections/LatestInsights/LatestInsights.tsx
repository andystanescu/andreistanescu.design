import Link from "next/link";
import { ArrowIcon } from "@/components/Icon/ArrowIcon";
import { ArticleSectionList } from "@/modules/insights/components/ArticleSectionList/ArticleSectionList";
import { getHomepageInsights } from "@/modules/insights/insights";
import { getSection } from "@/lib/homepage";
import { HomepageSectionHeader } from "@/components/home/SectionHeader/HomepageSectionHeader";
import styles from "./LatestInsights.module.css";

export function LatestInsights() {
  const insights = getHomepageInsights();
  const section = getSection("latest_insights")!;
  if (insights.length === 0) return null;

  return (
    <section id="latest_insights" className={`${styles.insights} section-dark`}>
      <div className={`container ${styles.insightsInner}`}>
        <HomepageSectionHeader
          eyebrow={section.eyebrow}
          title={section.headline}
          className={styles.sectionHeader}
          action={
            <Link href="/insights" className={styles.seeAll}>
              {section.cta_primary_label || "See all insights"}
              <ArrowIcon size={16} />
            </Link>
          }
        />

        <ArticleSectionList articles={insights} />
      </div>
    </section>
  );
}
