import { extensionPreferenceEnabled } from "../platform/extensions/preferences.ts";

/** Environment switches take precedence over the saved administrator choice. */
export function servicesAvailable(): boolean {
  return !["false", "0", "off"].includes((process.env.SERVICES_ADDON_ENABLED ?? "true").trim().toLowerCase()) && extensionPreferenceEnabled("services");
}

/** Insights remains enabled for existing sites; Core-only installations may disable it. */
export function insightsAvailable(): boolean {
  return !["false", "0", "off"].includes((process.env.INSIGHTS_ADDON_ENABLED ?? "true").trim().toLowerCase()) && extensionPreferenceEnabled("insights");
}

