import Link from "next/link";
import type { ExtensionReporting } from "@/platform/extensions/contract";
import { reportingLabels } from "@/platform/extensions/reportingLabels";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import type { EngagementRange, getEngagementDashboardData } from "@/lib/analytics";
import { displayJourneyCountry } from "@/lib/journeyContext";
import styles from "./VisitorJourneys.module.css";

type Journey = ReturnType<typeof getEngagementDashboardData>["journeys"][number];
type Props = { audience?: string; journeys: Journey[]; total: number; page: number; pageSize: number; range: EngagementRange; contentType: string | null; contentPage: number; titles: Record<string, string>; reporting?: readonly ExtensionReporting[] };
const actionLabels: Record<string, string> = { case_unlock: "Private case study unlocked", contact_submission: "Enquiry received", contact_cta: "Contact selected", cv_download: "CV download selected", cv_served: "CV PDF served", cv_redirect: "External CV redirect", cv_select: "CV purpose selected", cv_preview: "CV previewed", cv_pdf_preview: "PDF preview opened", related_open: "Related content selected", chapter_navigation: "Chapter selected", category_filter: "Category selected" };
function duration(value: number) { return value < 60 ? `${value}s` : `${Math.floor(value / 60)}m ${String(value % 60).padStart(2, "0")}s`; }
function date(value: string) { return new Date(`${value.replace(" ", "T")}Z`).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
function typeName(type: string, labels: ReturnType<typeof reportingLabels>) { return labels.types[type] ?? "General page"; }
function pageName(page: Journey["pages"][number], titles: Record<string, string>, labels: ReturnType<typeof reportingLabels>) {
  const known: Record<string, string> = { "/": "Homepage", "/about/cv": "CV preview", "/about": "About", "/contact": "Contact", "/work": "Case studies", "/insights": "Articles", ...labels.paths };
  return titles[page.page_key] || known[page.page_key] || (page.title && !page.title.includes("ConScept") ? page.title : page.page_key);
}
function ExpandIcon() { return <span className={styles.expand} aria-hidden="true"><AdminIcon name="action-plus" className={styles.plus} /><AdminIcon name="action-minus" className={styles.minus} /></span>; }
function href(props: Props, page: number) { const q = new URLSearchParams(); if (props.audience) q.set("audience", props.audience); if (props.range !== "30d") q.set("range", props.range); if (props.contentType) q.set("contentType", props.contentType); if (props.contentPage > 1) q.set("contentPage", String(props.contentPage)); if (page > 1) q.set("journeyPage", String(page)); return `/admin${q.size ? `?${q}` : ""}#visitor-journeys`; }

export function VisitorJourneys(props: Props) {
  const { journeys, total, page, pageSize, titles } = props;
  const labels = reportingLabels(props.reporting ?? []);
  const pages = Math.ceil(total / pageSize);
  return <section className={styles.panel} id="visitor-journeys" aria-labelledby="visitor-journeys-title">
    <header className={styles.header}><h2 id="visitor-journeys-title">Visitor journeys</h2><p>Selected sessions · most recent first</p></header>
    {journeys.length ? <><div className={styles.columns}><span /><span>When</span><span>Source · Country</span><span>Page sequence</span><span>Pages</span><span>Active attention</span><span>Outcome</span></div>
      {journeys.map((journey, index) => {
        const outcome = journey.contacted ? "Enquiry received" : journey.engagement === "deep" ? "Deep" : journey.engagement === "engaged" ? "Engaged" : journey.engagement === "explored" ? "Explored" : "Visited";
        const names = new Map(journey.pages.map(item => [item.page_key, pageName(item, titles, labels)]));
        const path = (journey.views.length ? journey.views : journey.pages).slice(0, 50)
          .map(item => names.get(item.page_key) ?? item.page_key).join(" → ") + (journey.views.length > 50 ? " …" : "");
        const location = `${journey.source} · ${displayJourneyCountry(journey.country)}`;
        return <details className={styles.journey} key={`${journey.started}-${index}`}>
          <summary className={styles.summary}><ExpandIcon /><span className={styles.when}><strong>{date(journey.started)}
            {journey.access.length > 0 && <span className={styles.accessLabel}>
              {journey.access[0].unlocked ? "Unlocked" : "Remembered"} · {journey.access[0].label}
              {journey.access.length > 1 && " +" + (journey.access.length - 1)}
            </span>}
          </strong><small>{location}</small></span><span className={styles.source} title={location}>{location}</span><span className={styles.path} title={path}>{path}</span><span className={styles.count}>{journey.pageCount}<span className={styles.pagesWord}> {journey.pageCount === 1 ? "page" : "pages"}</span></span><strong className={styles.attention}><span className={styles.mobileCount}>{journey.pageCount} {journey.pageCount === 1 ? "page" : "pages"} · </span>{duration(journey.activeSeconds)}<span className={styles.activeWord}> active</span></strong><span className={`${styles.tag} ${journey.contacted ? styles.highlight : ""}`}>{outcome}</span></summary>
          <div className={styles.detail}>
            {journey.access.length > 0 && <div className={styles.context}>
              {journey.access.map((entry, i) => <div key={i}>
                <strong>{entry.unlocked ? "Unlocked" : "Remembered access"} · {entry.title}</strong> — Password label · {entry.label}
              </div>)}
              Password labels identify the access used. Anyone with the password or the same browser could have visited.
            </div>}
            <p className={styles.context}>{journey.classification === "likely_human" ? "Likely human" : "Uncertain"} · {location} · {date(journey.started)} · {duration(journey.duration)} elapsed</p>
            <p className={styles.explanation}>{journey.views.length ? "The sequence shows up to 50 recorded views including repeat visits." : "No page views recorded. The sequence uses available page activity."} The page count and details below group repeat visits together.</p>
            <div className={styles.stepColumns}><span>Page</span><span>Active attention</span><span>Exposure</span><span>Significant interaction</span></div>
            <ol className={styles.steps}>{journey.pages.map((item, pageIndex) => {
              const signals = [...new Set(journey.actions.filter((action) => action.page_key === item.page_key).map((action) => labels.actions[action.detail] ?? actionLabels[action.detail]).filter(Boolean))];
              if (item.engagement_level === "deep") signals.unshift("Deep engagement");
              const exposure = item.eligible && item.eligible > 0 ? Math.round(Math.min(item.attended, item.eligible) / item.eligible * 100) : null;
              return <li className={styles.step} key={item.page_key}><span className={`${styles.marker} ${signals.length ? styles.markerActive : ""}`} aria-hidden="true" /><div className={styles.stepPage}><strong><span>{pageIndex + 1}</span> {pageName(item, titles, labels)}</strong><span className={styles.stepType}>{typeName(item.content_type, labels)}</span><small>{typeName(item.content_type, labels)} · {duration(item.active_seconds)} active · {exposure === null ? "exposure unavailable" : `${exposure}% attentive exposure`}</small></div><span className={styles.stepAttention}>{duration(item.active_seconds)}</span><span className={styles.stepExposure}>{exposure === null ? "—" : `${exposure}%`}</span><span className={styles.signals}>{signals.map((signal) => <span className={`${styles.tag} ${styles.highlight}`} key={signal}>{signal}</span>)}</span></li>;
            })}</ol>
            {journey.pages.length < journey.pageCount && <p className={styles.explanation}>Showing the first {journey.pages.length} of {journey.pageCount} recorded pages.</p>}
            <details className={styles.diagnostics}><summary>How this journey was classified <ExpandIcon /></summary><p>{journey.classification === "uncertain" ? "There was not enough recorded evidence to classify this session as likely human." : journey.measurementVersion >= 2 ? "This session met the current attention and interaction thresholds for likely-human activity." : "This older session met the previous likely-human rules; it was not reclassified using newer rules."} Its {journey.engagement} engagement level is based on the recorded page and session signals. Missing events may affect the result.</p>{journey.actionCount > journey.actions.length && <p>Showing the latest {journey.actions.length} of {journey.actionCount} recorded actions.</p>}</details>
          </div>
        </details>;
      })}
      <nav className={styles.footer} aria-label="Visitor journey pages"><span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total} qualifying journeys</span><div>{page > 1 && <Link href={href(props, page - 1)}>Previous</Link>}{page < pages && <Link href={href(props, page + 1)}>Show more journeys</Link>}</div></nav>
    </> : <EmptyState variant="inline" headingLevel="h3" title="No journeys for this period" description="Qualifying journeys will appear here when they are available." />}
  </section>;
}
