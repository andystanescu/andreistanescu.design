"use client";

import { useState } from "react";
import { FilterPill } from "@/components/FilterPill/FilterPill";
import filterStyles from "@/components/FilterPill/FilterPill.module.css";
import navigationStyles from "@/components/admin/NavigationPreview/NavigationPreview.module.css";
import type { HeroStyle } from "@/lib/heroStyle";

export function HeroStylePicker({ initial, latticeAvailable }: { initial: HeroStyle; latticeAvailable: boolean }) {
  const [selected, setSelected] = useState(initial);
  const options: readonly (readonly [HeroStyle, string])[] = [
    ...(latticeAvailable ? [["lattice", "Lattice"] as const] : []),
    ["centered-glow", "Centered glow"], ["showcase", "Showcase"], ["two-tone", "Two tone"],
  ];
  return <fieldset className={navigationStyles.styleOptions}>
    <legend>Hero style</legend>
    <input type="hidden" name="hero_style" value={selected} />
    <div className={filterStyles.filters}>{options.map(([value, label]) => <FilterPill key={value} selected={selected === value} onClick={(event) => {
      setSelected(value);
      const preview = event.currentTarget.closest('[data-page="homepage"]')?.querySelector<HTMLElement>("[data-hero-style]");
      if (preview) preview.dataset.heroStyle = value;
    }}>{label}</FilterPill>)}</div>
  </fieldset>;
}
