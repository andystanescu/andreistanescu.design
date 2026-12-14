import type { PlatformExtension } from "@/platform/extensions/contract";
import { insightsAvailable } from "@/lib/features";
import { migrateInsightsSchema, migrateInsightsCategories } from "./migration";
import { seedInsights, backfillInsightsContent } from "./starterContent";
import { insightHeroCollageItems } from "./heroCollage";
import { findRelatedArticle, listRelatedArticles } from "./relatedReading";
import { insightHomepageEvidence } from "./homepageEvidence";
import { insightTagValues } from "./existingTags";
import { insightDashboardLabels } from "./dashboardContent";
import { insightDashboardSummary } from "./dashboardSummary";
import { insightExtensionInventory } from "./extensionInventory";
import { insightSitemapPaths } from "./sitemap";
import { insightsTransfer } from "./contentTransfer";
import { insightsCategoryGuard, prepareInsightCategoryDeletion, updateInsightCategory } from "./categoryHooks";

export const insightsExtension: PlatformExtension = {
  id: "insights",
  contractVersion: 1,
  designSystem: {
    sources: {
      cards: ["src/components/insights/ArticlePreview/ArticlePreview.tsx", "src/components/insights/ArticlePreview/ArticlePreview.module.css", "src/components/insights/ArticleEditorialCard/ArticleEditorialCard.tsx", "src/components/insights/ArticleEditorialCard/ArticleEditorialCard.module.css"],
      layouts: ["src/components/insights/ArticleHero/ArticleHero.tsx", "src/components/insights/ArticleHero/ArticleHero.module.css"],
      "admin-editors": ["src/components/admin/InsightEditor/InsightEditor.tsx"],
    },
    examples: async (section) => (await import("./designSystem")).insightDesignSystemExamples(section),
  },
  listing: { name: "Insights", description: "Articles and editorial content, with topic filters and an archive.", icon: "admin-insights", manage: { label: "Manage articles", href: "/admin/insights" }, preview: "/insights", inventory: insightExtensionInventory },
  isEnabled: insightsAvailable,
  adminRoutePrefixes: ["/admin/insights", "/api/admin/insights"],
  homepageDestinations: { routePrefixes: ["/insights"] },
  sitemapPaths: insightSitemapPaths,
  transfer: insightsTransfer,
  adminNavigation: [{ group: "Content", label: "Insights", href: "/admin/insights", icon: "admin-insights" }],
  navigation: { pageSlugs: ["insights"], compactFooterLink: { pageSlug: "insights", label: "Articles", href: "/insights" } },
  homepageSections: [{ key: "latest_insights", label: "Latest Insights" }],
  publicSections: [
    { key: "latest_insights", load: async () => (await import("./sections/LatestInsights/LatestInsights")).LatestInsights },
    { key: "about_latest_insights", load: async () => (await import("./sections/AboutLatestInsights/AboutLatestInsights")).AboutLatestInsights },
  ],
  aboutSections: [{ key: "latest_insights", label: "Latest Insights", publicSection: "about_latest_insights" }],
  heroCollageItems: insightHeroCollageItems,
  relatedReading: { contentType: "article", list: listRelatedArticles, find: findRelatedArticle },
  homepageEvidence: insightHomepageEvidence,
  existingTagValues: insightTagValues,
  dashboardContentLabels: insightDashboardLabels,
  dashboardContentSummary: insightDashboardSummary,
  categories: { updated: updateInsightCategory, beforeDelete: prepareInsightCategoryDeletion, retainedDataGuard: insightsCategoryGuard },
  migrations: { schema: migrateInsightsSchema, beforeCategories: seedInsights, afterStarterContent: backfillInsightsContent, afterCategories: migrateInsightsCategories },
};
