import type { Insight } from "@/modules/insights/insights";
import { ArticleEditorialCard } from "@/modules/insights/components/ArticleEditorialCard/ArticleEditorialCard";
import { editorialDate } from "@/lib/articleEditorialOrder";
import { calculateReadingTime } from "@/lib/readingTime";
import styles from "./ArticleSectionList.module.css";

export function ArticleSectionList({ articles }: { articles: Insight[] }) {
  return <ol className={styles.list}>{articles.slice(0, 3).map((article, index) => <li key={article.slug}><ArticleEditorialCard variant={index === 0 ? "sectionLead" : "text"} slug={article.slug} title={article.title} excerpt={article.excerpt} topic={article.category} date={editorialDate(article.published_at)} author={article.author} minutes={calculateReadingTime(article.body)} image={article.cover_image || article.thumbnail_image} /></li>)}</ol>;
}
