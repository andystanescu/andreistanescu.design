import type { DatabaseSync } from "node:sqlite";
import type { DashboardContentCheck, DashboardContentSummary } from "../../platform/extensions/contract";
import { isValidSlug, metadataIssues, stripMarkup } from "../../lib/dashboardContentChecks";

type Article = { id: number; slug: string; title: string; excerpt: string; body: string; tags: string; thumbnail_image: string; cover_image: string; published: number; scheduled_at: string; meta_title: string; meta_description: string; canonical_url: string; og_image: string };
export function insightDashboardSummary(db: DatabaseSync, now: string): DashboardContentSummary {
  const articles = db.prepare("SELECT id, slug, title, excerpt, body, tags, thumbnail_image, cover_image, published, scheduled_at, meta_title, meta_description, canonical_url, og_image FROM insights ORDER BY id DESC").all() as Article[];
  const checks: DashboardContentCheck[] = [];
  for (const item of articles) {
    const href = `/admin/insights/${item.id}`;
    const label = item.title.trim() || `Article ${item.id}`;
    if (!item.published) checks.push({ label, detail: "Draft · review and publish when ready", href, group: "Publishing" });
    else if (item.scheduled_at && new Date(item.scheduled_at) > new Date(now)) checks.push({ label, detail: `Scheduled · publishes ${item.scheduled_at.replace("T", " ")} UK time`, href, group: "Publishing" });
    if (!item.title.trim()) checks.push({ label, detail: "Missing title", href, group: "Essentials" });
    if (!item.slug.trim() || !isValidSlug(item.slug)) checks.push({ label, detail: "Missing or invalid page slug", href, group: "Essentials" });
    if (!item.excerpt.trim()) checks.push({ label, detail: "Missing excerpt", href, group: "Essentials" });
    if (!stripMarkup(item.body)) checks.push({ label, detail: "Missing article content", href, group: "Essentials" });
    if (!item.thumbnail_image.trim()) checks.push({ label, detail: "Missing thumbnail image", href, group: "Essentials" });
    if (!item.tags.trim()) checks.push({ label, detail: "No article tags", href, group: "Essentials" });
    checks.push(...metadataIssues({ title: item.title, metaTitle: item.meta_title, metaDescription: item.meta_description, sourceDescription: item.excerpt, canonicalUrl: item.canonical_url, ogImage: item.og_image, thumbnail: item.thumbnail_image, cover: item.cover_image }).map((detail) => ({ label, detail, href, group: "Metadata" as const })));
  }
  return { stats: [{ kind: "published", label: "Published articles", value: articles.filter((item) => item.published).length, href: "/admin/insights" }, { kind: "draft", label: "Draft articles", value: articles.filter((item) => !item.published).length, href: "/admin/insights?status=draft" }], checks };
}
