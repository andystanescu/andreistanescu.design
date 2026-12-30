type Sample = {
  elapsedSeconds: number | null;
  activeSeconds: number;
  pageViews: number;
  distinctPages: number;
  engagedPages: number;
};

function median(values: number[]) {
  if (!values.length) return null;
  values.sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

function summarise(samples: Sample[]) {
  const elapsed = samples.flatMap(s => s.elapsedSeconds === null ? [] : [s.elapsedSeconds]);
  return {
    sessions: samples.length,
    timedSessions: elapsed.length,
    withRecordedAttention: samples.filter(s => s.activeSeconds > 0).length,
    withPageViews: samples.filter(s => s.pageViews > 0).length,
    withEngagedContent: samples.filter(s => s.engagedPages > 0).length,
    medianElapsedSeconds: median(elapsed),
    medianActiveSeconds: median(samples.map(s => s.activeSeconds)),
    medianPageViews: median(samples.map(s => s.pageViews)),
    medianDistinctPages: median(samples.map(s => s.distinctPages)),
    medianEngagedPages: median(samples.map(s => s.engagedPages)),
  };
}

export function createConversionTiming() {
  const content = new Map<string, number>();
  const groups: Record<"direct" | "contentOnly" | "intentOnly" | "contentAndIntent", Sample[]> = {
    direct: [], contentOnly: [], intentOnly: [], contentAndIntent: [],
  };
  return {
    record(intent: boolean, metrics: Omit<Sample, "engagedPages">, pages: ReadonlySet<string>) {
      for (const key of pages) content.set(key, (content.get(key) ?? 0) + 1);
      const sample = { ...metrics, engagedPages: pages.size };
      const path = sample.engagedPages
        ? (intent ? "contentAndIntent" : "contentOnly")
        : (intent ? "intentOnly" : "direct");
      groups[path].push(sample);
    },
    result() {
      return {
        engagedContent: Array.from(content, ([pageKey, sessions]) => ({ pageKey, sessions }))
          .sort((a, b) => b.sessions - a.sessions || a.pageKey.localeCompare(b.pageKey)),
        overall: summarise(Object.values(groups).flat()),
        direct: summarise(groups.direct),
        contentOnly: summarise(groups.contentOnly),
        intentOnly: summarise(groups.intentOnly),
        contentAndIntent: summarise(groups.contentAndIntent),
      };
    },
  };
}
