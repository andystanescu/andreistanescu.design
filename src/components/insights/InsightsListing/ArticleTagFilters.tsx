"use client";

import { FilterBar } from "@/components/FilterPill/FilterBar";

export function ArticleTagFilters({ tags, selected, onSelect }: { tags: string[]; selected: string; onSelect: (tag: string) => void }) {
  return <FilterBar options={tags.map((tag) => ({ value: tag, label: tag }))} selected={selected === "All" ? null : selected} onSelect={(value) => onSelect(value ?? "All")} label="Filter articles by tag" moreLabel="More article tags" />;
}
