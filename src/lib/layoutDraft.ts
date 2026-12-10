export const LAYOUT_SECTIONS = {
  homepage: { testimonials: "Testimonials", hero: "Hero", value: "The Value I Bring", approach: "Approach", selected_impact: "Selected Impact" },
  about: { testimonials: "Testimonials", hero: "Hero", drives_me: "What Drives Me", philosophy: "Philosophy", highlights: "Highlights", before_conscept: "Before ConScept" },
};
export type LayoutPage = keyof typeof LAYOUT_SECTIONS;
export type LayoutSection = { key: string; label: string; visible: boolean; fixed: boolean };
export function isLayoutPage(value: string): value is LayoutPage {
  return value === "homepage" || value === "about";
}
export function layoutSections(page: LayoutPage, rows: { key: string; visible: number; fixed: number }[], extraLabels: Record<string, string> = {}): LayoutSection[] {
  const labels: Record<string, string> = { ...LAYOUT_SECTIONS[page], ...extraLabels };
  return rows.filter((row) => Object.hasOwn(labels, row.key)).map((row) => ({
    key: row.key, label: labels[row.key], visible: row.key === "hero" || Boolean(row.visible), fixed: row.key === "hero" || Boolean(row.fixed),
  })).sort((a, b) => Number(b.fixed) - Number(a.fixed));
}
