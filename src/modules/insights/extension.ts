import type { PlatformExtension } from "@/platform/extensions/contract";
import { insightsAvailable } from "@/lib/features";
import { migrateInsightsSchema, migrateInsightsCategories } from "./migration";
import { seedInsights, backfillInsightsContent } from "./starterContent";

export const insightsExtension: PlatformExtension = {
  id: "insights",
  contractVersion: 1,
  isEnabled: insightsAvailable,
  migrations: { schema: migrateInsightsSchema, beforeCategories: seedInsights, afterStarterContent: backfillInsightsContent, afterCategories: migrateInsightsCategories },
};
