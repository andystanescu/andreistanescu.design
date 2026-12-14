import type { DesignSystemExample } from "@/platform/extensions/contract";
import { ArticlePreview } from "@/modules/insights/components/ArticlePreview/ArticlePreview";
import { ArticleHero } from "@/modules/insights/components/ArticleHero/ArticleHero";

export function insightDesignSystemExamples(section: string): DesignSystemExample[] {
  if (section === "cards") return [{ section, title: "Article preview", rule: "The article listing uses this preview component.", code: `import { ArticlePreview } from "@/modules/insights/components/ArticlePreview/ArticlePreview";\n\n<ArticlePreview slug="article" title="Article title" excerpt="Introduction" minutes={5} />`, preview: <ArticlePreview slug="example" title="Making decisions visible" excerpt="An example article." minutes={5} /> }];
  if (section === "layouts") return [{ section, title: "Article hero", rule: "The article hero combines a category, headline, summary, byline and sharing control.", code: `import { ArticleHero } from "@/modules/insights/components/ArticleHero/ArticleHero";\n\n<ArticleHero slug="example" title="Article title" excerpt="Introduction" author="Author" publishedAt="2025-01-01" dateLabel="1 Jan 2025" readingMinutes={5} />`, preview: <ArticleHero slug="example" title="A clearer way to make decisions" excerpt="A short introduction to the article." author="Example author" publishedAt="2025-01-01" dateLabel="1 Jan 2025" readingMinutes={5} /> }];
  return [];
}
