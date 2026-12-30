"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FilterBar } from "@/components/FilterPill/FilterBar";
import type { JourneyFilters } from "@/lib/journeyStages";
import styles from "./VisitorJourneys.module.css";

type Group = keyof JourneyFilters;
type Props = {
  filters: JourneyFilters;
  resetHref: string;
  stages: Record<JourneyFilters["stages"][number], string>;
  signals: Record<JourneyFilters["signals"][number], string>;
};

export function JourneyFilterTags({ filters, resetHref, stages, signals }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic<Record<Group, string[]>>(filters);

  function apply(next: Record<Group, string[]>) {
    const url = new URL(resetHref, window.location.origin);
    for (const value of next.stages) url.searchParams.append("journeyStage", value);
    for (const value of next.signals) url.searchParams.append("journeySignal", value);
    startTransition(() => {
      setCurrent(next);
      router.push(url.pathname + url.search + url.hash, { scroll: false });
    });
  }

  function group(key: Group, label: string, options: Record<string, string>, moreLabel: string) {
    const values = current[key];
    return <div className={styles.filterTags}>
      <strong>{label}</strong>
      <FilterBar label={label} moreLabel={moreLabel} selected={values}
        options={Object.entries(options).map(([value, label]) => ({ value, label }))}
        onSelect={value => {
          const next = value === null ? [] : values.includes(value)
            ? values.filter(item => item !== value) : [...values, value];
          apply({ ...current, [key]: next });
        }} />
    </div>;
  }

  return <div className={styles.filters} aria-busy={pending}>
    {group("stages", "Journey stage", stages, "More journey stages")}
    {group("signals", "Qualification signal", signals, "More qualification signals")}
    <div className={styles.filterNote}>
      <p>Match any selected stage and any selected signal. Signals count up to the first enquiry.</p>
      {(current.stages.length > 0 || current.signals.length > 0) &&
        <button type="button" onClick={() => apply({ stages: [], signals: [] })}>Clear filters</button>}
    </div>
  </div>;
}
