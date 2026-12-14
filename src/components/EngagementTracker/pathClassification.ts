import type { ExtensionAnalytics } from "../../platform/extensions/contract";
import type { EngagementContentType } from "../../lib/analytics";

export function classifyPath(path: string, extensions: readonly ExtensionAnalytics[]): { contentType: EngagementContentType; contentId: string } {
  if (path === "/") return { contentType: "home", contentId: "" };
  if (path === "/work") return { contentType: "work_index", contentId: "" };
  if (path.startsWith("/work/")) return { contentType: "case_study", contentId: path.slice(6) };
  if (path === "/insights") return { contentType: "articles_index", contentId: "" };
  if (path.startsWith("/insights/")) return { contentType: "article", contentId: path.slice(10) };
  for (const extension of extensions) {
    if (path === extension.pathPrefix) return { contentType: extension.indexType, contentId: "" };
    if (path.startsWith(`${extension.pathPrefix}/`)) return { contentType: extension.detailType, contentId: path.slice(extension.pathPrefix.length + 1) };
  }
  if (path === "/about") return { contentType: "about", contentId: "" };
  if (path === "/contact") return { contentType: "contact", contentId: "" };
  return { contentType: "page", contentId: "" };
}

export function extensionActionFor(contentType: EngagementContentType, target: Pick<Element, "closest">, extensions: readonly ExtensionAnalytics[]): string | undefined {
  return extensions.find((extension) => contentType === extension.detailType && target.closest(`[${extension.action.attribute}]`))?.action.detail;
}
