export const HERO_STYLES = ["lattice", "centered-glow", "showcase", "two-tone"] as const;
export type HeroStyle = typeof HERO_STYLES[number];

export function readHeroStyle(content: string, latticeAvailable: boolean): HeroStyle {
  try {
    const style = JSON.parse(content || "{}").heroStyle;
    if (HERO_STYLES.includes(style) && (style !== "lattice" || latticeAvailable)) return style;
  } catch { /* Existing content may not contain hero settings. */ }
  return latticeAvailable ? "lattice" : "centered-glow";
}
