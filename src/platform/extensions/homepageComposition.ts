import type { ComponentType } from "react";
import { Services } from "@/components/home/Services/Services";
import { LatestInsights } from "@/components/home/LatestInsights/LatestInsights";
import { AboutLatestInsights } from "@/components/about/AboutLatestInsights/AboutLatestInsights";
import { installedExtensions } from "./installed";

// Application composition: Core-only distributions can register no section components.
const components: Record<string, Record<string, ComponentType>> = { services: { services: Services }, insights: { latest_insights: LatestInsights } };
const aboutComponents: Record<string, Record<string, ComponentType>> = { insights: { latest_insights: AboutLatestInsights } };

export function getExtensionHomepageComponents(): Record<string, ComponentType> {
  const result: Record<string, ComponentType> = {};
  for (const extension of installedExtensions) if (extension.isEnabled()) {
    for (const section of extension.homepageSections ?? []) {
      const component = components[extension.id]?.[section.key];
      if (component) result[section.key] = component;
    }
  }
  return result;
}

export function getExtensionAboutComponents(): Record<string, ComponentType> {
  const result: Record<string, ComponentType> = {};
  for (const extension of installedExtensions) if (extension.isEnabled()) {
    for (const section of extension.aboutSections ?? []) {
      const component = aboutComponents[extension.id]?.[section.key];
      if (component) result[section.key] = component;
    }
  }
  return result;
}
