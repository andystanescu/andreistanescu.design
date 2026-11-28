import { db } from "@/lib/db";
import { ukDateTimeValue } from "@/lib/dateUtils";
import { insightsAvailable } from "@/lib/features";

export type Insight = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  cover_image: string;
  thumbnail_image: string;
  published_at: string;
  scheduled_at: string;
  position: number;
  published: number;
  category: string;
  author: string;
  tags: string;
  meta_title: string;
  meta_description: string;
  meta_keywords: string;
  canonical_url: string;
  og_image: string;
  no_index: number;
};

// Order = recency/curation via `position` — the first entry is the one
// featured on the homepage. Managed entirely from /admin/insights; an empty
// result hides "Latest Insights" and shows an empty state on /insights.
export function getInsights(): Insight[] {
  if (!insightsAvailable()) return [];
  const now = ukDateTimeValue();
  return db
    .prepare(
      "SELECT * FROM insights WHERE published = 1 AND (scheduled_at = '' OR scheduled_at <= ?) ORDER BY position ASC, id ASC"
    )
    .all(now) as Insight[];
}

/** Follow the admin order so its first eligible article is featured. */
export function getHomepageInsights(): Insight[] {
  return getInsights().slice(0, 3);
}

export function getInsightBySlug(slug: string, includeUnpublished = false): Insight | undefined {
  if (!insightsAvailable()) return undefined;
  let normalizedSlug = slug;
  try {
    normalizedSlug = decodeURIComponent(slug);
  } catch {
    // Keep the original value; the query will safely return no match.
  }
  return db
    .prepare(includeUnpublished ? "SELECT * FROM insights WHERE slug = ?" : "SELECT * FROM insights WHERE slug = ? AND published = 1 AND (scheduled_at = '' OR scheduled_at <= ?)")
    .get(...(includeUnpublished ? [normalizedSlug] : [normalizedSlug, ukDateTimeValue()])) as Insight | undefined;
}

// "Keep reading" on an article page — a fresh random sample (excluding the
// article itself) on every request, up to `count` articles.
export function getRandomInsights(excludeSlug: string, count: number): Insight[] {
  if (!insightsAvailable()) return [];
  return db
    .prepare(
      "SELECT * FROM insights WHERE published = 1 AND (scheduled_at = '' OR scheduled_at <= ?) AND slug != ? ORDER BY RANDOM() LIMIT ?"
    )
    .all(ukDateTimeValue(), excludeSlug, count) as Insight[];
}
