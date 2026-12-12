import type { DatabaseSync } from "node:sqlite";
import type { DashboardContentLabel, PlatformExtension } from "./contract";

export function dashboardContentLabels(db: DatabaseSync, extensions: readonly PlatformExtension[]): DashboardContentLabel[] {
  return extensions.flatMap((extension) => extension.isEnabled() ? [...(extension.dashboardContentLabels?.(db) ?? [])] : []);
}

export function dashboardContentSummaries(db: DatabaseSync, extensions: readonly PlatformExtension[], now: string) {
  return extensions.flatMap((extension) => extension.isEnabled() && extension.dashboardContentSummary ? [extension.dashboardContentSummary(db, now)] : []);
}
