import type { DatabaseSync } from "node:sqlite";
import type { ExtensionInventory } from "../../platform/extensions/contract";
import { ukDateTimeValue } from "../../lib/dateUtils";

export function insightExtensionInventory(db: DatabaseSync, enabled: boolean): ExtensionInventory {
  const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'insights'").get();
  const columns = exists ? new Set((db.prepare("PRAGMA table_info(insights)").all() as { name: string }[]).map((column) => column.name)) : new Set<string>();
  const articles = exists ? db.prepare(`SELECT published, ${columns.has("scheduled_at") ? "scheduled_at" : "'' AS scheduled_at"}, ${columns.has("tags") ? "tags" : "'' AS tags"} FROM insights`).all() as { published: number; scheduled_at: string; tags: string }[] : [];
  const now = ukDateTimeValue();
  const live = articles.filter((item) => item.published && (!item.scheduled_at || item.scheduled_at <= now)).length;
  const drafts = articles.filter((item) => !item.published).length;
  const scheduled = articles.length - live - drafts;
  const tags = new Set(articles.flatMap((item) => (item.tags || "").split(/[,;\n|*·]+/).map((tag) => tag.trim().toLocaleLowerCase()).filter(Boolean)));
  const content = `${articles.length} ${articles.length === 1 ? "article" : "articles"} · ${drafts} ${drafts === 1 ? "draft" : "drafts"} · ${scheduled} scheduled · ${tags.size} ${tags.size === 1 ? "tag" : "tags"}`;
  return {
    rows: [
      { label: "Public pages", value: `${enabled ? "" : "Hidden · "}/insights and ${live} published article ${live === 1 ? "page" : "pages"}` },
      { label: "Navigation", value: enabled ? "Available in the main and footer navigation" : "Hidden from the main and footer navigation" },
      { label: "Content", value: enabled ? content : `Kept · ${content}` },
      { label: "Admin", value: enabled ? "Content › Insights" : "Unavailable until re-enabled" },
    ],
    hidden: ["The Insights page and published articles, including links to them.", "Insights navigation and related sections."],
    retained: [`${articles.length} ${articles.length === 1 ? "article" : "articles"}, including ${drafts} ${drafts === 1 ? "draft" : "drafts"}, and their content remain saved.`],
  };
}
