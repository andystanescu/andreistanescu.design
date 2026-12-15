"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { PageHero } from "@/components/PageHero/PageHero";
import type { Insight } from "@/modules/insights/insights";
import { calculateReadingTime } from "@/lib/readingTime";
import { ArticleEditorialCard } from "@/modules/insights/components/ArticleEditorialCard/ArticleEditorialCard";
import { editorialDate, orderArticlesByDate, splitEditorialArticles } from "@/lib/articleEditorialOrder";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { Button } from "@/components/Button/Button";
import { ArticleTagFilters } from "./ArticleTagFilters";
import styles from "./InsightsListing.module.css";
import filterStyles from "@/components/FilterPill/FilterPill.module.css";

function getTags(value: string) {
  return value.split(/[,;\n|*·]+/).map((tag) => tag.trim()).filter(Boolean);
}

function getFilterValues(insight: Insight) {
  return Array.from(new Set([insight.category.trim(), ...getTags(insight.tags)].filter(Boolean)));
}

export function InsightsListing({ insights, eyebrow, title, standfirst, authorName, authorImage }: { insights: Insight[]; eyebrow: string; title: string; standfirst: ReactNode; authorName: string; authorImage: string }) {
  const [selectedTag, setSelectedTag] = useState("All");
  const [visibleCount, setVisibleCount] = useState(9);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const tags = useMemo(
    () => Array.from(new Set(insights.flatMap(getFilterValues))),
    [insights]
  );
  const orderedInsights = useMemo(() => orderArticlesByDate(insights), [insights]);
  const filteredInsights = orderedInsights.filter(
    (insight) => selectedTag === "All" || getFilterValues(insight).includes(selectedTag)
  );
  const { featured, covers, remaining } = splitEditorialArticles(filteredInsights);
  const visibleArticles = remaining.slice(0, visibleCount);
  const cardProps = (article: Insight) => ({ slug: article.slug, title: article.title, excerpt: article.excerpt, topic: article.category || getTags(article.tags)[0] || "Insights", date: editorialDate(article.published_at), author: article.author, authorImage: article.author.trim().toLocaleLowerCase() === authorName.trim().toLocaleLowerCase() ? authorImage : "", minutes: calculateReadingTime(article.body), image: article.cover_image || article.thumbnail_image });

  const selectTag = (tag: string) => {
    if (tag !== selectedTag) window.dispatchEvent(new Event("conscept:category-filter"));
    setSelectedTag(tag);
    setVisibleCount(9);
  };

  if (insights.length === 0) return null;

  return (
    <>
      <PageHero variant="index" subtitleBelowTitle eyebrow={eyebrow} title={title} standfirst={standfirst} tools={<><ArticleTagFilters tags={tags} selected={selectedTag} onSelect={selectTag} /><span className={styles.count} aria-live="polite">{filteredInsights.length} {filteredInsights.length === 1 ? "article" : "articles"}</span></>} />
      <div className="container">
      <h2 ref={resultsHeading} tabIndex={-1} className={styles.resultsHeading}>Articles</h2>
      {featured && <section className={styles.featuredSection}><ArticleEditorialCard key={featured.slug} {...cardProps(featured)} variant="hero" className={filterStyles.filterResults} /></section>}
      {covers.length > 0 && <section className={styles.coverSection} aria-labelledby="featured-articles"><h2 id="featured-articles" className={`label-eyebrow ${styles.sectionLabel}`}>Featured</h2><div className={styles.coverGrid}>{covers.map((article) => <ArticleEditorialCard key={article.slug} {...cardProps(article)} variant="cover" className={filterStyles.filterResults} />)}</div></section>}
      {remaining.length > 0 && <section className={styles.listSection} aria-labelledby="more-articles"><h2 id="more-articles" className={`label-eyebrow ${styles.sectionLabel}`}>More articles</h2><div className={styles.articleList}>{visibleArticles.map((article) => <ArticleEditorialCard key={article.slug} {...cardProps(article)} variant="text" className={filterStyles.filterResults} />)}</div>{visibleCount < remaining.length && <button type="button" className={styles.loadMore} onClick={() => setVisibleCount((count) => count + 9)}>Load more articles <span aria-hidden="true">↓</span></button>}</section>}
      {selectedTag !== "All" && filteredInsights.length === 0 && <section key={selectedTag} className={`${styles.gridSection} ${filterStyles.filterResults}`}>
        <EmptyState reason="no-results" announce title={`No articles in ${selectedTag}`} description="Try another category or show every published article." context={`Filtered by: ${selectedTag}`} action={<Button variant="secondary" onClick={() => { selectTag("All"); requestAnimationFrame(() => resultsHeading.current?.focus()); }}>Show all articles</Button>} />
      </section>}
      </div>
    </>
  );
}
