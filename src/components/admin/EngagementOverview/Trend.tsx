import type { readSegmentTrends } from "@/lib/segmentTrends";
import styles from "./EngagementOverview.module.css";

export type Trends = ReturnType<typeof readSegmentTrends>;
export type TotalTrend = Trends["totals"];

type Series<K extends string> = {
  current: Record<K, number | null>;
  previous: Record<K, number | null> | null;
  changes: { countPercent: object; ratePoints: object } | null;
  series: { interval: string; current: { start: string; values: Record<K, number | null> | null }[] };
};

const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

export function Trend<K extends string>({ data, field, actual, compact = false }: {
  data?: Series<K>; field: K; actual?: number | null; compact?: boolean;
}) {
  if (!data || (actual !== undefined && data.current[field] !== actual)) return null;
  const { series, changes } = data;
  const points = field.endsWith("Rate") || field === "enquiryRateAfterIntent";
  const delta = changes && ((points ? changes.ratePoints : changes.countPercent) as Partial<Record<K, number | null>>)[field];
  const previous = data.previous?.[field];
  const format = (n: number) => points ? number.format(n * 100) + "%" : number.format(n);
  const values = series.current.map(p => p.values?.[field] ?? null);
  const observed = values.filter(v => v !== null);
  const peak = Math.max(0, ...observed);
  const chart = !compact && observed.length > 1 && peak > 0;
  if (!chart && delta == null) return null;
  const amount = delta == null ? "" : (delta !== 0 && Math.abs(delta) < 0.1 ? "<0.1" : number.format(Math.abs(delta)));
  const summary = delta == null || previous == null ? "" :
    `${delta > 0 ? "Up" : delta < 0 ? "Down" : "Unchanged"} ${amount} ${points ? "percentage points" : "percent"} from ${format(previous)} in the previous equivalent period`;
  const description = chart ? `${series.interval === "day" ? "Daily" : "Monthly"} trend. First recorded value ${format(observed[0])}, last ${format(observed[observed.length - 1])}, highest ${format(peak)}. ${observed.length} of ${values.length} intervals measured.` : "";
  const label = [summary, description].filter(Boolean).join(". ");
  return <span className={styles.trend} role="img" aria-label={label} title={label}>
    {chart && <svg aria-hidden="true" viewBox={`0 0 ${values.length * 4} 20`} preserveAspectRatio="none">
      {values.map((value, i) => {
        if (value === null) return null;
        const height = 1 + 19 * value / peak;
        return <rect key={series.current[i].start} x={4*i} y={20-height} width="3" height={height} />;
      })}
    </svg>}
    {delta != null && <span aria-hidden="true" className={`${styles.change} ${delta < 0 ? styles.down : delta > 0 ? styles.up : ""}`}>
      {delta > 0 ? "▲ +" : delta < 0 ? "▼ −" : ""}{amount}{points ? " pp" : "%"}
    </span>}
  </span>;
}
