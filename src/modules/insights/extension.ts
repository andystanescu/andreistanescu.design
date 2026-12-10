import type { PlatformExtension } from "@/platform/extensions/contract";
import { insightsAvailable } from "@/lib/features";
import { migrateInsightsSchema, migrateInsightsCategories } from "./migration";
import { seedInsights, backfillInsightsContent } from "./starterContent";
import { insightHeroCollageItems } from "./heroCollage";

export const insightsExtension: PlatformExtension = {
  id: "insights",
  contractVersion: 1,
  isEnabled: insightsAvailable,
  homepageSections: [{ key: "latest_insights", label: "Latest Insights" }],
  aboutSections: [{ key: "latest_insights", label: "Latest Insights" }],
  heroCollageItems: insightHeroCollageItems,
  migrations: { schema: migrateInsightsSchema, beforeCategories: seedInsights, afterStarterContent: backfillInsightsContent, afterCategories: migrateInsightsCategories },
};
