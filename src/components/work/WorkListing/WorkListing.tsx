"use client";

import { useRef, useState, type ReactNode } from "react";
import { PageHero } from "@/components/PageHero/PageHero";
import { ProjectCollection, type ProjectSummary } from "@/components/work/ProjectCollection/ProjectCollection";
import { FilterBar } from "@/components/FilterPill/FilterBar";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { Button } from "@/components/Button/Button";
import filterStyles from "@/components/FilterPill/FilterPill.module.css";
import styles from "./WorkListing.module.css";

type Category = { id: number; name: string };
type Study = ProjectSummary & { categoryIds: number[] };

export function WorkListing({ studies, categories, eyebrow, title, standfirst }: { studies: Study[]; categories: Category[]; eyebrow: string; title: string; standfirst: ReactNode }) {
  const [selected, setSelected] = useState<number | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const visibleStudies = selected === null ? studies : studies.filter((study) => study.categoryIds.includes(selected));
  const selectedName = categories.find((category) => category.id === selected)?.name;
  const selectCategory = (category: number | null) => {
    if (category !== selected) window.dispatchEvent(new Event("conscept:category-filter"));
    setSelected(category);
  };

  return <>
    <PageHero variant="index" subtitleBelowTitle eyebrow={eyebrow} title={title} standfirst={standfirst} tools={<><FilterBar options={categories.map((category) => ({ value: String(category.id), label: category.name }))} selected={selected === null ? null : String(selected)} onSelect={(value) => selectCategory(value === null ? null : Number(value))} label="Filter case studies by category" moreLabel="More case study categories" /><span className={styles.count} aria-live="polite">{visibleStudies.length} {visibleStudies.length === 1 ? "case study" : "case studies"}</span></>} />
    <div className={`container ${styles.listing}`}>
    <h2 ref={resultsHeading} tabIndex={-1} className={styles.resultsHeading}>Case studies</h2>
    {visibleStudies.length > 0 ? <ProjectCollection studies={visibleStudies} resultClassName={filterStyles.filterResults} /> : <EmptyState key={selected} className={filterStyles.filterResults} reason="no-results" announce title={`Nothing published in ${selectedName} yet`} description="I’m still writing up this work. Browse another category, or view all case studies." context={selectedName ? `Filtered by: ${selectedName}` : undefined} action={<Button variant="secondary" onClick={() => { selectCategory(null); requestAnimationFrame(() => resultsHeading.current?.focus()); }}>Show all case studies</Button>} />}
    </div>
  </>;
}
