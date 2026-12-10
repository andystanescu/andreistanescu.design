/** Invalid or missing dates follow dated articles; equal dates retain editorial order. */
export function orderArticlesByDate<T extends { published_at: string }>(articles: readonly T[]): T[] {
  return articles.map((article, index) => ({ article, index, date: Date.parse(article.published_at) }))
    .sort((a, b) => (Number.isFinite(b.date) ? b.date : -Infinity) - (Number.isFinite(a.date) ? a.date : -Infinity) || a.index - b.index)
    .map(({ article }) => article);
}

export function editorialDate(value: string): string {
  const date = new Date(value);
  if (!value.trim() || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

/** Avoid a single cover card when the list contains only two articles. */
export function splitEditorialArticles<T>(articles: readonly T[]) {
  const coverCount = articles.length >= 3 ? 2 : 0;
  return { featured: articles[0], covers: articles.slice(1, 1 + coverCount), remaining: articles.slice(1 + coverCount) };
}
