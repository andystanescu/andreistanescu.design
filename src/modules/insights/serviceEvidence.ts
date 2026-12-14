import type { DatabaseSync } from "node:sqlite";
import type { ServiceEvidenceItem } from "@/platform/extensions/contract";
import { calculateReadingTime } from "@/lib/readingTime";

const normalizeCategory = (value: string) => value.toLocaleLowerCase("en-GB").replace(/[^a-z0-9]+/g, " ").trim();

/** Preserve the existing editorial order, category aliases and publication rules. */
export function insightServiceEvidence(db: DatabaseSync, categoryNames: readonly string[], now: string): ServiceEvidenceItem[] {
  const names = new Set(categoryNames.map(normalizeCategory));
  const articles = db.prepare("SELECT slug, title, excerpt, body, category FROM insights WHERE published = 1 AND (scheduled_at = '' OR scheduled_at <= ?) ORDER BY position ASC, id ASC").all(now) as Array<{ slug: string; title: string; excerpt: string; body: string; category: string }>;
  return articles.filter((article) => names.has(normalizeCategory(article.category))).map((article) => ({ type: "article", title: article.title, description: article.excerpt, metadata: `${calculateReadingTime(article.body)} MIN READ`, href: `/insights/${encodeURIComponent(article.slug)}` }));
}
