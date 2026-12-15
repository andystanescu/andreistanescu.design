import Link from "next/link";
import { ArrowIcon } from "@/components/Icon/ArrowIcon";
import { getInsights } from "@/modules/insights/insights";
import { ArticleSectionList } from "@/modules/insights/components/ArticleSectionList/ArticleSectionList";
import { getSection } from "@/lib/about";
import { AboutSectionShell } from "@/components/about/AboutSectionShell/AboutSectionShell";
import styles from "../LatestInsights/LatestInsights.module.css";

export function AboutLatestInsights() {
  const insights = getInsights();
  const section = getSection("latest_insights")!;
  if (insights.length === 0) {
    return null;
  }

  return (
    <AboutSectionShell
      id="latest_insights"
      variant="separated"
      eyebrow={section.eyebrow}
      heading={section.headline}
      intro={section.description}
      action={
          <Link href="/insights" className={styles.seeAll}>
              {section.cta_label || "See all insights"}
            <ArrowIcon size={16} />
          </Link>
      }
    >
      <ArticleSectionList articles={insights} />
    </AboutSectionShell>
  );
}
