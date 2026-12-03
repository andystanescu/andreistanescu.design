"use client";

import { useMemo, useState } from "react";
import type { Insight } from "@/data/insights";
import { calculateReadingTime } from "@/lib/readingTime";
import { ArticlePreview } from "@/components/insights/ArticlePreview/ArticlePreview";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { ArticleTagFilters } from "./ArticleTagFilters";
import styles from "./InsightsListing.module.css";

function getTags(value: string) {
  return value.split(/[,;\n|*·]+/).map((tag) => tag.trim()).filter(Boolean);
}

function getFilterValues(insight: Insight) {
  return Array.from(new Set([insight.category.trim(), ...getTags(insight.tags)].filter(Boolean)));
}

export function InsightsListing({ insights }: { insights: Insight[] }) {
  const [selectedTag, setSelectedTag] = useState("All");
  const [visibleCount, setVisibleCount] = useState(9);
  const tags = useMemo(
    () => Array.from(new Set(insights.flatMap(getFilterValues))),
    [insights]
  );
  const filteredInsights = insights.filter(
    (insight) => selectedTag === "All" || getFilterValues(insight).includes(selectedTag)
  );
  const featured = filteredInsights[0];
  const additional = filteredInsights.slice(1);
  const visibleArticles = additional.slice(0, visibleCount);

  const selectTag = (tag: string) => {
    if (tag !== selectedTag) window.dispatchEvent(new Event("conscept:category-filter"));
    setSelectedTag(tag);
    setVisibleCount(9);
  };

  if (insights.length === 0) return null;

  return (
    <>
      <section className={styles.featuredSection}>
        <ArticleTagFilters tags={tags} selected={selectedTag} onSelect={selectTag} />

        {featured && <ArticlePreview key={featured.slug} className={styles.filterResults} slug={featured.slug} category={featured.category} title={featured.title} excerpt={featured.excerpt} minutes={calculateReadingTime(featured.body)} thumbnail={featured.thumbnail_image} featured headingLevel="h2" />}
      </section>

      {additional.length > 0 && (
        <section className={styles.gridSection}>
          <div className={styles.grid}>
            {visibleArticles.map((article) => (
              <ArticlePreview key={article.slug} className={styles.filterResults} slug={article.slug} category={article.category || getTags(article.tags)[0]} title={article.title} excerpt={article.excerpt} minutes={calculateReadingTime(article.body)} />
            ))}
          </div>
          {insights.length >= 8 && visibleCount < additional.length && (
            <button type="button" className={styles.loadMore} onClick={() => setVisibleCount((count) => count + 9)}>
              Load more articles <span aria-hidden="true">↓</span>
            </button>
          )}
        </section>
      )}
      {selectedTag !== "All" && filteredInsights.length === 0 && <section key={selectedTag} className={`${styles.gridSection} ${styles.filterResults}`}>
        <EmptyState eyebrow="No matches" title={`No articles in ${selectedTag}`} description="Try another category or show every published article." action={<button type="button" onClick={() => selectTag("All")}>Show all articles</button>} />
      </section>}
    </>
  );
}
