import type { DatabaseSync } from "node:sqlite";
import type { ExtensionEngagementRule, PlatformExtension } from "./contract";

const numericFields = ["engagedAttention", "engagedDepth", "engagedAlternateAttention", "engagedAlternateInteractions", "deepAttention", "deepDepth", "deepInteractions"] as const;

function validate(rule: ExtensionEngagementRule) {
  return typeof rule.contentType === "string" && /^[a-z][a-z0-9_]*$/.test(rule.contentType) && numericFields.every((key) => Number.isInteger(rule[key]) && rule[key] >= 0 && rule[key] <= 86400) && rule.engagedDepth <= 100 && rule.deepDepth <= 100;
}

/** Persist rules for historic events even when their owner is disabled or removed. */
export function registerEngagementRules(db: DatabaseSync, extensions: readonly PlatformExtension[]) {
  const owner = db.prepare("SELECT extension_id FROM extension_engagement_rules WHERE content_type = ?");
  const save = db.prepare("INSERT INTO extension_engagement_rules VALUES (?, ?, ?) ON CONFLICT(content_type) DO UPDATE SET rule_json = excluded.rule_json");
  for (const extension of extensions) {
    const rule = extension.analytics?.engagement;
    if (!rule) continue;
    if (!validate(rule) || rule.contentType !== extension.analytics?.detailType) throw new Error(`Invalid engagement rule for ${extension.id}`);
    const existing = owner.get(rule.contentType) as { extension_id: string } | undefined;
    if (existing && existing.extension_id !== extension.id) throw new Error(`Engagement type ${rule.contentType} is already owned by ${existing.extension_id}`);
    save.run(rule.contentType, extension.id, JSON.stringify(rule));
  }
}

export function readEngagementRules(db: DatabaseSync): ReadonlyMap<string, ExtensionEngagementRule> {
  const rows = db.prepare("SELECT content_type, rule_json FROM extension_engagement_rules").all() as Array<{ content_type: string; rule_json: string }>;
  return new Map(rows.map((row) => {
    const rule = JSON.parse(row.rule_json) as ExtensionEngagementRule;
    if (!validate(rule) || rule.contentType !== row.content_type) throw new Error(`Invalid stored engagement rule for ${row.content_type}`);
    return [row.content_type, rule];
  }));
}

export function extensionEngagement(rule: ExtensionEngagementRule, page: { active_seconds: number; max_depth: number; interaction_count: number }) {
  return {
    engaged: (page.active_seconds >= rule.engagedAttention && page.max_depth >= rule.engagedDepth) || (page.active_seconds >= rule.engagedAlternateAttention && page.interaction_count >= rule.engagedAlternateInteractions),
    deep: page.active_seconds >= rule.deepAttention && page.max_depth >= rule.deepDepth && page.interaction_count >= rule.deepInteractions,
  };
}
