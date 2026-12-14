import { Nav } from "@/components/Nav/Nav";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer/Footer";
import { RichContent } from "@/components/RichContent/RichContent";
import { getInsights } from "@/modules/insights/insights";
import { getPublishedPage } from "@/lib/pages";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { InsightsListing } from "@/modules/insights/components/InsightsListing/InsightsListing";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { PageHero } from "@/components/PageHero/PageHero";
import { getSettings } from "@/lib/settings";
import styles from "./insights.module.css";

export function generateMetadata(): Metadata {
  const page = getPublishedPage("insights");
  return page ? pageMetadata(page, "/insights") : {};
}

export default function InsightsPage() {
  const page = getPublishedPage("insights");
  if (!page) notFound();
  const insights = getInsights();
  const settings = getSettings();
  const plainInsights = insights.map((insight) => ({
    id: insight.id,
    slug: insight.slug,
    title: insight.title,
    excerpt: insight.excerpt,
    body: insight.body,
    cover_image: insight.cover_image,
    thumbnail_image: insight.thumbnail_image,
    published_at: insight.published_at,
    scheduled_at: insight.scheduled_at,
    position: insight.position,
    published: insight.published,
    category: insight.category,
    author: insight.author,
    tags: insight.tags,
    meta_title: insight.meta_title,
    meta_description: insight.meta_description,
    meta_keywords: insight.meta_keywords,
    canonical_url: insight.canonical_url,
    og_image: insight.og_image,
    no_index: insight.no_index,
  }));

  return (
    <>
      <Nav />
      <main className={styles.main}>
        {insights.length === 0 ? (
          <><PageHero variant="index" subtitleBelowTitle eyebrow={page.eyebrow} title={page.title} standfirst={<RichContent html={page.body} />} /><div className={`container ${styles.empty}`}><EmptyState subtitleBelowTitle eyebrow="Articles" title="No articles published yet" description="New writing will appear here as soon as it is published." /></div></>
        ) : (
          <InsightsListing insights={plainInsights} eyebrow={page.eyebrow} title={page.title} standfirst={<RichContent html={page.body} />} authorName={settings.author_name} authorImage={settings.about_hero_image} />
        )}
      </main>
      <Footer />
    </>
  );
}
