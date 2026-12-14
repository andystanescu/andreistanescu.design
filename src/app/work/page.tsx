import { Nav } from "@/components/Nav/Nav";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer/Footer";
import { RichContent } from "@/components/RichContent/RichContent";
import { ExtensionPublicSection } from "@/platform/extensions/ExtensionPublicSection";
import { WorkListing } from "@/components/work/WorkListing/WorkListing";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { PageHero } from "@/components/PageHero/PageHero";
import { getCaseStudies } from "@/data/caseStudies";
import { getPublishedPage } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { getCategories, getCaseStudyCategoryIds } from "@/lib/categories";
import styles from "./work.module.css";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const page = getPublishedPage("work");
  return page ? pageMetadata(page, "/work") : {};
}

export default function WorkPage() {
  const page = getPublishedPage("work");
  if (!page) notFound();
  const CASE_STUDIES = getCaseStudies();
  const settings = getSettings();
  const featured = CASE_STUDIES[0];
  return (
    <>
      <Nav />
      <main className={styles.main}>
        {!featured ? (
          <><PageHero variant="index" subtitleBelowTitle eyebrow={page.eyebrow} title={page.title} standfirst={<RichContent html={page.body} />} /><div className="container"><EmptyState subtitleBelowTitle eyebrow="Selected work" title="Case studies are on their way" description="Published projects will appear here when they are ready to share." /></div></>
        ) : (
          <WorkListing eyebrow={page.eyebrow} title={page.title} standfirst={<RichContent html={page.body} />} categories={getCategories().map(({ id, name }) => ({ id, name }))} studies={CASE_STUDIES.map((study) => ({
            slug: study.slug, title: study.title, description: study.description,
            thumbnail_image: study.thumbnail_image, cover_image: study.cover_image, hero_code: study.hero_code, category: study.category,
            eyebrow: study.eyebrow, year: study.year, in_progress: study.in_progress,
            password_required: study.password_required, categoryIds: getCaseStudyCategoryIds(study.id),
          }))} />
        )}

        <section className={`${styles.outcome} section-dark`} aria-labelledby="work-outcome-title">
          <div className="container" data-scroll-group>
            <div className={styles.outcomeGrid}>
              <div><h2 id="work-outcome-title" className="heading-02">{settings.work_outcome_title}</h2><p className="label-eyebrow section-subtitle" style={{ color: "var(--text-accent)" }}>The outcome</p></div>
              <p className="body-default" style={{ color: "var(--text-secondary)" }}>{settings.work_outcome_body}</p>
            </div>
          </div>
        </section>
      </main>
      <ExtensionPublicSection section="latest_insights" />
      <Footer />
    </>
  );
}
