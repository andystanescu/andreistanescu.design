import { MEASUREMENT_VERSION } from "./engagementMeasurement.ts";
import { extensionEngagement } from "../platform/extensions/engagementRules.ts";
import type { ExtensionEngagementRule } from "../platform/extensions/contract";

// Deterministic thresholds are intentionally centralized and content-aware.
export const ENGAGEMENT_RULES = {
  idleAfterSeconds: 45,
  checkpointSeconds: 20,
  exploreAttentionSeconds: 20,
  article: { engagedAttention: 60, engagedDepth: 50, deepAttention: 180, deepDepth: 90 },
  case_study: { engagedAttention: 90, engagedChapters: 3, deepAttention: 180, deepChapters: 4 },
  page: { engagedAttention: 45, engagedDepth: 50, deepAttention: 120, deepDepth: 75 },
} as const;

export const passiveActions: readonly string[] = ["cv_preview", "cv_served", "cv_redirect"];

export function interactionValue(type: string, detail: string) {
  return type === "interaction" || (type === "action" && !passiveActions.includes(detail)) ? 1 : 0;
}

export function pageEngagement(page: { content_type: string; active_seconds: number; max_depth: number; chapter_count: number; interaction_count: number }, version = 1, meaningfulAction = false, attendedSection = false, extensionRules: ReadonlyMap<string, ExtensionEngagementRule> = new Map()) {
  const type = page.content_type;
  const isCase = type === "case_study";
  const isArticle = type === "article";
  const contribution = extensionRules.get(type);
  const extensionResult = contribution ? extensionEngagement(contribution, page) : undefined;
  const rules: { engagedAttention: number; engagedDepth?: number; engagedChapters?: number; deepAttention: number; deepDepth?: number; deepChapters?: number } = isArticle ? ENGAGEMENT_RULES.article : isCase ? ENGAGEMENT_RULES.case_study : ENGAGEMENT_RULES.page;
  const explored = version >= MEASUREMENT_VERSION ? page.active_seconds >= ENGAGEMENT_RULES.exploreAttentionSeconds || meaningfulAction || attendedSection : page.active_seconds >= ENGAGEMENT_RULES.exploreAttentionSeconds || page.max_depth >= 25 || page.interaction_count >= 1 || page.chapter_count >= 1;
  const engaged = isCase
    ? (page.active_seconds >= rules.engagedAttention && page.chapter_count >= (rules.engagedChapters ?? 0)) || (page.active_seconds >= 120 && page.max_depth >= 50)
    : isArticle
      ? (page.active_seconds >= rules.engagedAttention && page.max_depth >= (rules.engagedDepth ?? 0)) || (page.active_seconds >= 90 && page.max_depth >= 25)
      : extensionResult?.engaged ?? (page.active_seconds >= rules.engagedAttention && page.max_depth >= (rules.engagedDepth ?? 0));
  const deep = isCase
    ? page.active_seconds >= rules.deepAttention && page.chapter_count >= (rules.deepChapters ?? 0)
    : isArticle
      ? page.active_seconds >= rules.deepAttention && page.max_depth >= (rules.deepDepth ?? 0)
      : extensionResult?.deep ?? (page.active_seconds >= rules.deepAttention && page.max_depth >= (rules.deepDepth ?? 0));
  return deep ? "deep" : engaged ? "engaged" : explored ? "explored" : "visited";
}
