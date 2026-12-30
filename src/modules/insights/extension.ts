import type { PlatformExtension } from "@/platform/extensions/contract";
import { insightsAvailable } from "@/lib/features";
import { migrateInsightsSchema, migrateInsightsCategories } from "./migration";
import { migrateInsightsNavigation, seedInsightsPageContent, backfillInsightsContent } from "./starterContent";
import { insightHeroCollageItems } from "./heroCollage";
import { findRelatedArticle, listRelatedArticles } from "./relatedReading";
import { insightHomepageEvidence } from "./homepageEvidence";
import { insightTagValues } from "./existingTags";
import { insightDashboardLabels, insightOpportunityInventory } from "./dashboardContent";
import { insightDashboardSummary } from "./dashboardSummary";
import { insightExtensionInventory } from "./extensionInventory";
import { insightSitemapPaths } from "./sitemap";
import { insightsTransfer } from "./contentTransfer";
import { insightsCategoryGuard, prepareInsightCategoryDeletion, updateInsightCategory } from "./categoryHooks";
import { insightServiceEvidence } from "./serviceEvidence";
import { insightPublicRouteExists } from "./publicRoute";

export const insightsExtension: PlatformExtension = {
  id: "insights",
  contractVersion: 1,
  designSystem: {
    sources: {
      cards: ["src/modules/insights/components/ArticlePreview/ArticlePreview.tsx", "src/modules/insights/components/ArticlePreview/ArticlePreview.module.css", "src/modules/insights/components/ArticleEditorialCard/ArticleEditorialCard.tsx", "src/modules/insights/components/ArticleEditorialCard/ArticleEditorialCard.module.css"],
      layouts: ["src/modules/insights/components/ArticleHero/ArticleHero.tsx", "src/modules/insights/components/ArticleHero/ArticleHero.module.css"],
      "admin-editors": ["src/modules/insights/components/InsightEditor/InsightEditor.tsx"],
    },
    examples: async (section) => (await import("./designSystem")).insightDesignSystemExamples(section),
  },
  listing: { name: "Insights", description: "Articles and editorial content, with topic filters and an archive.", icon: "admin-insights", manage: { label: "Manage articles", href: "/admin/insights" }, preview: "/insights", inventory: insightExtensionInventory },
  isEnabled: insightsAvailable,
  adminRoutePrefixes: ["/admin/insights", "/api/admin/insights"],
  homepageDestinations: { routePrefixes: ["/insights"] },
  publicRouteExists: insightPublicRouteExists,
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
  serviceEvidence: insightServiceEvidence,
  existingTagValues: insightTagValues,
  opportunityInventory: insightOpportunityInventory,
  dashboardContentLabels: insightDashboardLabels,
  dashboardContentSummary: insightDashboardSummary,
  categories: { updated: updateInsightCategory, beforeDelete: prepareInsightCategoryDeletion, retainedDataGuard: insightsCategoryGuard },
  migrations: { schema: migrateInsightsSchema, afterCoreSchema: migrateInsightsNavigation, afterStarterContent: (db) => { seedInsightsPageContent(db); backfillInsightsContent(db); }, afterCategories: migrateInsightsCategories },
};
