import type { DatabaseSync } from "node:sqlite";
import type { EngagementRange } from "./analytics";
import type { CvPurpose } from "./cvHighlights";

export type CvMetric = "cv_select" | "cv_preview" | "cv_pdf_preview" | "download";
export const cvVersion = (purpose?: CvPurpose) => purpose ? JSON.stringify([purpose.id, purpose.name]) : "";

export function readCvMetrics(db: DatabaseSync, range: EngagementRange, purposes: CvPurpose[]) {
  const params = range === "all" ? [] : ["-" + range.slice(0, -1) + " days"];
  const counts = db.prepare(`SELECT content_id, event_type, COUNT(*) AS total, MAX(id) AS latest
    FROM analytics_events WHERE content_type = 'cv'
    AND event_type IN ('cv_select','cv_preview','cv_pdf_preview','download')
    ${params.length ? "AND created_at >= datetime('now', ?)" : ""}
    GROUP BY content_id, event_type ORDER BY latest DESC`).all(...params) as Array<{ content_id: string; event_type: CvMetric; total: number }>;
  const row = (id: string, name: string) => ({ id, name, cv_select: 0, cv_preview: 0, cv_pdf_preview: 0, download: 0 });
  const rows = new Map([["", row("", "Standard CV")]]);
  for (const purpose of purposes) rows.set(purpose.id, row(purpose.id, purpose.name));
  const totals = row("total", "Total");
  for (const event of counts) {
    let id = "", name = "Standard CV";
    if (event.content_id) {
      try {
        const version = JSON.parse(event.content_id);
        if (!Array.isArray(version) || version.length !== 2 || !version.every(value => typeof value === "string")) continue;
        [id, name] = version;
      } catch { continue; }
    }
    const item = rows.get(id) ?? row(id, name);
    item[event.event_type] += event.total;
    totals[event.event_type] += event.total;
    rows.set(id, item);
  }
  return { rows: [...rows.values()], totals };
}
