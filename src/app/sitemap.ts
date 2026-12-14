import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/seo";
import { getPublishedPage } from "@/lib/pages";
import { ukDateTimeValue } from "@/lib/dateUtils";
import { installedExtensions } from "@/platform/extensions/installed";
import { extensionSitemapPaths } from "@/platform/extensions/sitemap";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const corePaths = ["", "about", "approach", "work", "contact"];
  const legalPaths = ["privacy", "terms"].filter((path) => getPublishedPage(path));
  const urls: MetadataRoute.Sitemap = [...corePaths, ...legalPaths].map((path) => ({ url: `${SITE_URL}/${path}` }));
  const studies = db.prepare("SELECT slug FROM case_studies WHERE published = 1 AND password_required = 0").all() as { slug: string }[];
  urls.push(...extensionSitemapPaths(db, installedExtensions, ukDateTimeValue()).map((path) => ({ url: `${SITE_URL}${path}` })));
  urls.push(...studies.map(({ slug }) => ({ url: `${SITE_URL}/work/${encodeURIComponent(slug)}` })));
  return urls;
}
