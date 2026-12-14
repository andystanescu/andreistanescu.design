import type { ExtensionReporting } from "./contract";

export function reportingLabels(items: readonly ExtensionReporting[]) {
  return {
    groups: { case_study: "Case studies", article: "Articles", general: "General pages", ...Object.fromEntries(items.map((item) => [item.contentType, item.groupLabel])) } as Record<string, string>,
    types: { case_study: "Case study", article: "Article", ...Object.fromEntries(items.map((item) => [item.contentType, item.singularLabel])) } as Record<string, string>,
    paths: Object.fromEntries(items.map((item) => [item.indexPath, item.indexLabel])) as Record<string, string>,
    actions: Object.fromEntries(items.map((item) => [item.actionDetail, item.actionLabel])) as Record<string, string>,
    metrics: Object.fromEntries(items.map((item) => [item.contentType, item.metricLabel])) as Record<string, string>,
  };
}
