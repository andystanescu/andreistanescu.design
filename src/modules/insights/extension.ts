import type { PlatformExtension } from "@/platform/extensions/contract";
import { insightsAvailable } from "@/lib/features";
import { migrateInsightsSchema, migrateInsightsCategories } from "./migration";
import { seedInsights, backfillInsightsContent } from "./starterContent";
import { insightHeroCollageItems } from "./heroCollage";
import { findRelatedArticle, listRelatedArticles } from "./relatedReading";
import { insightHomepageEvidence } from "./homepageEvidence";
import { insightTagValues } from "./existingTags";
import { insightDashboardLabels } from "./dashboardContent";

export const insightsExtension: PlatformExtension = {
  id: "insights",
  contractVersion: 1,
  isEnabled: insightsAvailable,
  homepageSections: [{ key: "latest_insights", label: "Latest Insights" }],
  aboutSections: [{ key: "latest_insights", label: "Latest Insights" }],
  heroCollageItems: insightHeroCollageItems,
  relatedReading: { contentType: "article", list: listRelatedArticles, find: findRelatedArticle },
  homepageEvidence: insightHomepageEvidence,
  existingTagValues: insightTagValues,
  dashboardContentLabels: insightDashboardLabels,
  migrations: { schema: migrateInsightsSchema, beforeCategories: seedInsights, afterStarterContent: backfillInsightsContent, afterCategories: migrateInsightsCategories },
};
