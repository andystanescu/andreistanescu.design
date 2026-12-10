import type { PlatformExtension } from "./contract";

export const CORE_HOMEPAGE_LABELS: Record<string, string> = {
  testimonials: "Testimonials", hero: "Hero", value: "The Value I Bring", approach: "Approach", selected_impact: "Selected Impact",
};

export const CORE_ABOUT_LABELS: Record<string, string> = {
  testimonials: "Testimonials", hero: "Hero", drives_me: "What Drives Me", philosophy: "Philosophy", highlights: "Highlights", before_conscept: "Before ConScept",
};

export function enabledHomepageSections(extensions: readonly PlatformExtension[]) {
  return extensions.filter((extension) => extension.isEnabled()).flatMap((extension) => extension.homepageSections ?? []);
}

export function homepageLabels(extensions: readonly PlatformExtension[]) {
  const labels = { ...CORE_HOMEPAGE_LABELS };
  for (const section of enabledHomepageSections(extensions)) labels[section.key] = section.label;
  return labels;
}

export function aboutLabels(extensions: readonly PlatformExtension[]) {
  const labels = { ...CORE_ABOUT_LABELS };
  for (const extension of extensions) if (extension.isEnabled()) {
    for (const section of extension.aboutSections ?? []) labels[section.key] = section.label;
  }
  return labels;
}

/** Keep grouped sections together at their first visible position without altering saved order. */
export function arrangeHomepageSections(order: readonly string[], groups: readonly (readonly string[])[]): string[] {
  const result: string[] = [];
  const emitted = new Set<string>();
  for (const key of order) {
    if (emitted.has(key)) continue;
    const group = groups.find((item) => item.includes(key));
    const members = group ? order.filter((item) => group.includes(item)) : [key];
    for (const member of members) if (!emitted.has(member)) { result.push(member); emitted.add(member); }
  }
  return result;
}

export function homepageSectionGroups(extensions: readonly PlatformExtension[]): string[][] {
  return enabledHomepageSections(extensions).filter((section) => section.groupWith?.length).map((section) => [section.key, ...section.groupWith!]);
}
