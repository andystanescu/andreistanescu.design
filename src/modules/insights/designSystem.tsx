import type { DesignSystemExample } from "@/platform/extensions/contract";
import { ArticlePreview } from "@/modules/insights/components/ArticlePreview/ArticlePreview";
import { ArticleHero } from "@/modules/insights/components/ArticleHero/ArticleHero";
import { ArticleEditorialCard } from "@/modules/insights/components/ArticleEditorialCard/ArticleEditorialCard";

export function insightDesignSystemExamples(section: string): DesignSystemExample[] {
  if (section === "cards") return [
    { section, title: "Article preview", rule: "This card appears in supporting article sections across the site.", code: `import { ArticlePreview } from "@/modules/insights/components/ArticlePreview/ArticlePreview";\n\n<ArticlePreview slug="article" title="Article title" excerpt="Introduction" minutes={5} />`, preview: <ArticlePreview slug="example" title="Making decisions visible" excerpt="An example article." minutes={5} /> },
    ...(["hero", "cover", "text", "sectionLead"] as const).map((variant) => ({ section, title: `Editorial article · ${variant === "hero" ? "lead story" : variant === "cover" ? "image led" : variant === "sectionLead" ? "section lead" : "text only"}`, rule: variant === "sectionLead" ? "Used to lead article sections outside the Insights listing." : "Used on the Insights listing. The example link is disabled.", code: `import { ArticleEditorialCard } from "@/modules/insights/components/ArticleEditorialCard/ArticleEditorialCard";\n\n<ArticleEditorialCard slug="example" title="A clearer way to work" excerpt="A short introduction." topic="Design" date="1 Jan 2026" author="Author" minutes={5} variant="${variant}" />`, preview: <ArticleEditorialCard slug="example" title="A clearer way to work" excerpt="A short introduction to the ideas behind the work." topic="Design" date="1 Jan 2026" author="Example author" image="/assets/lattice-diagram.svg" minutes={5} variant={variant} /> })),
  ];
  if (section === "layouts") return [{ section, title: "Article hero", rule: "The article hero combines a category, headline, summary, byline and sharing control.", code: `import { ArticleHero } from "@/modules/insights/components/ArticleHero/ArticleHero";\n\n<ArticleHero slug="example" title="Article title" excerpt="Introduction" author="Author" publishedAt="2025-01-01" dateLabel="1 Jan 2025" readingMinutes={5} />`, preview: <ArticleHero slug="example" title="A clearer way to make decisions" excerpt="A short introduction to the article." author="Example author" publishedAt="2025-01-01" dateLabel="1 Jan 2025" readingMinutes={5} /> }];
  return [];
}
