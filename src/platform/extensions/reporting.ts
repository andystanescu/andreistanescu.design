import type { DatabaseSync } from "node:sqlite";
import type { ExtensionReporting, PlatformExtension } from "./contract";

function valid(item: ExtensionReporting) {
  return item && typeof item.contentType === "string" && /^[a-z][a-z0-9_]*$/.test(item.contentType) && !["case_study", "article", "general"].includes(item.contentType) && typeof item.indexPath === "string" && /^\/[a-z0-9-]+$/.test(item.indexPath) && typeof item.actionDetail === "string" && /^[a-z_]+$/.test(item.actionDetail) && [item.groupLabel, item.singularLabel, item.indexLabel, item.actionLabel, item.metricLabel].every((value) => typeof value === "string" && value.trim().length > 0 && value.length <= 100);
}

export function registerReporting(db: DatabaseSync, extensions: readonly PlatformExtension[]) {
  const owner = db.prepare("SELECT extension_id FROM extension_reporting WHERE content_type = ?");
  const save = db.prepare("INSERT INTO extension_reporting VALUES (?, ?, ?) ON CONFLICT(content_type) DO UPDATE SET metadata_json = excluded.metadata_json");
  for (const extension of extensions) {
    const item = extension.analytics?.reporting;
    if (!item) continue;
    if (!valid(item) || item.contentType !== extension.analytics?.detailType || item.actionDetail !== extension.analytics.action.detail) throw new Error(`Invalid reporting metadata for ${extension.id}`);
    const existing = owner.get(item.contentType) as { extension_id: string } | undefined;
    if (existing && existing.extension_id !== extension.id) throw new Error(`Reporting type ${item.contentType} is already owned by ${existing.extension_id}`);
    save.run(item.contentType, extension.id, JSON.stringify(item));
  }
}

export function readReporting(db: DatabaseSync): ExtensionReporting[] {
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='extension_reporting'").get()) return [];
  return (db.prepare("SELECT content_type, metadata_json FROM extension_reporting ORDER BY rowid").all() as Array<{ content_type: string; metadata_json: string }>).map((row) => {
    const item = JSON.parse(row.metadata_json) as ExtensionReporting;
    if (!valid(item) || item.contentType !== row.content_type) throw new Error(`Invalid stored reporting metadata for ${row.content_type}`);
    return item;
  });
}
