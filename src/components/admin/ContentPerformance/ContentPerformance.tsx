import { Trend, type Trends } from "../EngagementOverview/Trend";
import Link from "next/link";
import type { ExtensionReporting } from "@/platform/extensions/contract";
import { reportingLabels } from "@/platform/extensions/reportingLabels";
import type { ContentGroup, ContentPerformanceData, PerformanceGroup, PerformanceItem } from "@/lib/contentPerformance";
import type { OverviewRange } from "@/lib/engagementOverview";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import styles from "./ContentPerformance.module.css";

type Labels = ReturnType<typeof reportingLabels>;
type Props = { trends?: Trends["content"]; journeyQuery?: string; audience?: string; data: ContentPerformanceData; range: OverviewRange; titles: Record<string, string>; editLinks: Record<string, string>; journeyPage: number; reporting?: readonly ExtensionReporting[] };

function ExpandIcon() {
  return <span className={styles.expandIcon} aria-hidden="true"><AdminIcon name="action-plus" className={styles.expandPlus} /><AdminIcon name="action-minus" className={styles.expandMinus} /></span>;
}

function duration(value: number | null) {
  if (value === null) return "—";
  if (value < 60) return `${value}s`;
  return `${Math.floor(value / 60)}m ${String(value % 60).padStart(2, "0")}s`;
}
function name(item: PerformanceItem, titles: Record<string, string>, labels: Labels) {
  if (titles[item.pageKey]) return titles[item.pageKey];
  const known: Record<string, string> = { "/": "Homepage", "/contact": "Contact", "/about": "About", "/work": "Case studies", "/insights": "Articles", ...labels.paths };
  return known[item.pageKey] || (item.title && !item.title.includes("ConScept") && !item.title.startsWith("/") ? item.title : item.pageKey.split("/").filter(Boolean).map((part) => part.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())).join(" / ") || "Homepage");
}
function href(range: OverviewRange, group: ContentGroup | null, page: number, journeyPage: number, audience?: string, journeyQuery = "") {
  const params = new URLSearchParams(journeyQuery);
  if (audience) params.set("audience", audience);
  if (range !== "30d") params.set("range", range);
  if (group) params.set("contentType", group);
  if (group && page > 1) params.set("contentPage", String(page));
  if (journeyPage > 1) params.set("journeyPage", String(journeyPage));
  return `/admin${params.size ? `?${params}` : ""}#content-performance`;
}
function exposure(item: PerformanceItem) {
  return item.measuredSessions >= 20 && item.exposurePercent !== null ? `${item.exposurePercent}%` : "—";
}
function exposureDetail(item: PerformanceItem) {
  if (!item.measuredSessions) return "Not measured for these sessions";
  return item.measuredSessions < 20 ? `Insufficient data · ${item.measuredSessions} measurable sessions` : `${item.measuredSessions} measurable sessions`;
}
function Item({ trend, item, titles, editLinks, range, peers, labels }: { trend?: Trends["content"][number]; item: PerformanceItem; titles: Record<string, string>; editLinks: Record<string, string>; range: OverviewRange; peers: PerformanceItem[]; labels: Labels }) {
  const title = name(item, titles, labels);
  const rate = item.sessions >= 20 ? Math.round((item.engaged / item.sessions) * 100) : null;
  const contribution = item.intentContributionRate === null ? null : Math.round(item.intentContributionRate * 100);
  const contributionNote = contribution === null
    ? "Insufficient data · " + item.eligibleViews + " of 20 eligible sessions"
    : (item.intentDirect + item.intentAssisted) + " of " + item.eligibleViews + " eligible sessions";
  const safeLink = /^\/(?:[\w\-/]*)$/.test(item.pageKey);
  const comparison = [item, ...peers.filter((peer) => peer.pageKey !== item.pageKey && peer.sessions >= 20)].slice(0, 3);
  const comparable = item.sessions >= 20 && comparison.length > 1;
  const maxEngaged = Math.max(0, ...comparison.map((peer) => peer.engaged));
  const typeLabel = labels.types[item.group] ?? "Page";
  return <details className={styles.item}>
    <summary className={styles.itemSummary}>
      <span className={styles.itemTitle} title={title}>{title}</span>
      <span className={styles.sessions}><span className={styles.srOnly}>Selected sessions: </span>{item.sessions}<small aria-hidden="true">Sessions</small></span>
      <span className={styles.engaged}><span className={styles.bar} aria-hidden="true">{rate !== null && <i style={{ width: `${rate}%` }} />}</span><strong>{item.engaged}</strong><Trend data={trend} field="engaged" actual={item.engaged} /><small>Engaged</small><span className={styles.srOnly}> engaged sessions</span></span>
      <span className={styles.attention}><span>{duration(item.medianAttention)}</span><small>Attention</small><span className={styles.srOnly}> median attentive time per page session</span></span>
      <span className={styles.intent}><span className={styles.srOnly}>High-intent sessions: </span>{item.highIntentSessions}<small aria-hidden="true">High intent</small></span>
      <span className={styles.contribution} title={contributionNote}>
        {contribution !== null && <span className={styles.contributionBar} aria-hidden="true"><i style={{ width: contribution + "%" }} /></span>}
        <span><span className={styles.srOnly}>Contribution rate: </span>{contribution === null ? <><span aria-hidden="true">—</span><span className={styles.srOnly}>{contributionNote}</span></> : contribution + "%"}</span>
        <small aria-hidden="true">Contribution rate</small>
      </span><ExpandIcon />
    </summary>
    <div className={styles.itemDetails}>
      <header className={styles.detailHeader}>
        <div className={styles.detailMeta}><span className={styles.detailTag}>{typeLabel}</span><span>{range === "all" ? "All time" : `Last ${range.slice(0, -1)} days`}</span></div>
        <h3>{title}</h3>
        <div className={styles.detailLinks}>{safeLink && <Link href={item.pageKey}>View page ↗</Link>}{editLinks[item.pageKey] && <Link href={editLinks[item.pageKey]}>Edit {typeLabel.toLowerCase()}</Link>}</div>
      </header>
      <h4 className={styles.metricHeading}>Consumption</h4>
      <div className={`${styles.detailMetrics} ${styles.detailMetricsThree}`}>
        <div><span>Selected sessions</span><strong>{item.sessions.toLocaleString()}</strong><Trend data={trend} field="sessions" actual={item.sessions} /><small>Sessions on this page</small></div>
        <div><span>Meaningfully engaged</span><strong>{item.engaged.toLocaleString()}</strong><Trend data={trend} field="engaged" actual={item.engaged} /><small>{rate === null ? "Not enough sessions for a rate" : `${rate}% of this page’s sessions`}</small></div>
        <div><span>Deep engagements</span><strong>{item.deep.toLocaleString()}</strong><Trend data={trend} field="deep" actual={item.deep} /><small>{item.engaged >= 20 ? `${Math.round(item.deep / item.engaged * 100)}% of engaged sessions` : "Not enough engaged sessions for a rate"}</small></div>
      </div>
      <div className={`${styles.detailMetrics} ${styles.detailMetricsTwo}`}>
        <div><span>Active attention</span><strong>{duration(item.medianAttention)}</strong><small>Median per page session</small></div>
        <div><span>Meaningful exposure</span><strong>{exposure(item)}</strong><small>{item.measuredSessions >= 20 ? `Mean share of sections · ${item.measuredSessions} measurable sessions` : exposureDetail(item)}</small></div>
      </div>
      <h4 className={styles.metricHeading}>Intent</h4>
      <div className={`${styles.detailMetrics} ${styles.detailMetricsThree}`}>
        <div><span>High-intent sessions</span><strong>{item.highIntentSessions}</strong><small>Includes visits after the session qualified</small></div>
        <div><span>Direct intent</span><strong>{item.intentDirect}</strong><Trend data={trend} field="intentDirect" actual={item.intentDirect} /><small>First qualifying action on this page after a view</small></div>
        <div><span>Assisted intent</span><strong>{item.intentAssisted}</strong><Trend data={trend} field="intentAssisted" actual={item.intentAssisted} /><small>Viewed before the session qualified elsewhere</small></div>
      </div>
      <div className={`${styles.detailMetrics} ${styles.detailMetricsTwo}`}>
        <div><span>Contribution rate</span><strong>{contribution === null ? "—" : contribution + "%"}</strong><Trend data={trend} field="intentContributionRate" /><small>{contributionNote}</small></div>
        <div><span>Eligible sessions</span><strong>{item.eligibleViews}</strong><small>Sessions with a recorded page view under current tracking</small></div>
      </div>
      <h4 className={styles.metricHeading}>Conversion</h4>
      <div className={`${styles.detailMetrics} ${styles.detailMetricsTwo}`}>
        <div><span>Direct enquiries</span><strong>{item.contactDirect}</strong><Trend data={trend} field="contactDirect" actual={item.contactDirect} /><small>First accepted enquiry submitted here</small></div>
        <div><span>Assisted enquiries</span><strong>{item.submissionSessions}</strong><Trend data={trend} field="submissionSessions" actual={item.submissionSessions} /><small>Viewed before the first accepted enquiry elsewhere</small></div>
      </div>
      <div className={`${styles.detailMetrics} ${styles.detailMetricsTwo}`}>
        <div><span>Direct CV downloads</span><strong>{item.cvDirect}</strong><Trend data={trend} field="cvDirect" actual={item.cvDirect} /><small>First CV PDF served here</small></div>
        <div><span>Assisted CV downloads</span><strong>{item.cvSessions}</strong><Trend data={trend} field="cvSessions" actual={item.cvSessions} /><small>Viewed before the first CV PDF was served elsewhere</small></div>
      </div>
      <p className={styles.attribution}>Each outcome counts once per session. Several pages can assist the same outcome. Event order alone cannot establish cause.</p>
      <section className={styles.comparison} aria-label={`Comparison with ${(labels.groups[item.group] ?? "Pages").toLowerCase()}`}>
        <h4>Compared with other {(labels.groups[item.group] ?? "Pages").toLowerCase()}</h4>
        {comparable ? <><div className={styles.comparisonRows}>{comparison.map((peer, index) => <div className={styles.comparisonRow} key={peer.pageKey}><span title={index === 0 ? title : name(peer, titles, labels)}>{index === 0 ? "This page" : name(peer, titles, labels)}</span><span className={styles.comparisonBar} aria-hidden="true"><i className={index === 0 ? styles.currentBar : undefined} style={{ width: `${maxEngaged ? peer.engaged / maxEngaged * 100 : 0}%` }} /></span><strong>{peer.engaged} engaged</strong></div>)}</div><p>Showing available pages in this group, ranked by engaged sessions.</p></> : <p>Comparison is available when at least two displayed pages each have 20 selected sessions.</p>}
      </section>
      <details className={styles.diagnostics}><summary>Additional signals <ExpandIcon /></summary>
      <dl>
        <div><dt>Scroll reach 25 / 50 / 75 / 90 / 100%</dt><dd>{item.depth25} / {item.depth50} / {item.depth75} / {item.depth90} / {item.reachedEnd}</dd></div>
        <div><dt>Sessions with a later recorded page view</dt><dd>{item.onward}</dd></div>
        {item.measuredSessions > 0 && <><div><dt>Sessions returning to a section</dt><dd>{item.returns} of {item.measuredSessions} measurable sessions</dd></div>{item.outcomeMeasured > 0 && <div><dt>Sessions reaching outcomes</dt><dd>{item.outcomesReached} of {item.outcomeMeasured} sessions with identifiable outcomes</dd></div>}</>}
        {item.trackedSessions > 0 && <><div><dt>Related reading selected</dt><dd>{item.relatedOpened} of {item.trackedSessions} newer-tracker sessions</dd></div>{labels.metrics[item.group] && <div><dt>{labels.metrics[item.group]}</dt><dd>{item.evidenceOpened} of {item.trackedSessions} newer-tracker sessions</dd></div>}<div><dt>Contact links selected</dt><dd>{item.contactClicks} of {item.trackedSessions} newer-tracker sessions</dd></div>{(item.pageKey === "/about" || item.pageKey === "/about/cv" || item.cvClicks > 0) && <div><dt>CV download selected</dt><dd>{item.cvClicks} of {item.trackedSessions} newer-tracker sessions</dd></div>}</>}
      </dl>
      <p>Scroll reach shows how far visitors scrolled. Exposure measures the share of sections that received at least five seconds of attentive visibility.</p>
      </details>
    </div>
  </details>;
}
function GroupRows({ byKey, journeyQuery, audience, group, titles, editLinks, range, journeyPage, selected, labels }: { byKey: Map<string, Trends["content"][number]>; journeyQuery?: string; audience?: string; group: PerformanceGroup; titles: Record<string, string>; editLinks: Record<string, string>; range: OverviewRange; journeyPage: number; selected: boolean; labels: Labels }) {
  return <><div className={styles.groupHeading}><strong>{labels.groups[group.group]}</strong><span>{group.itemCount} {group.itemCount === 1 ? "page" : "pages"}</span></div>{group.items.map((item) => <Item trend={byKey.get(item.group + ":" + item.pageKey)} key={item.pageKey} item={item} titles={titles} editLinks={editLinks} range={range} peers={group.items} labels={labels} />)}{!selected && group.itemCount > group.items.length && <Link className={styles.more} href={href(range, group.group, 1, journeyPage, audience, journeyQuery)}>View all {group.itemCount} pages <span aria-hidden="true">→</span></Link>}</>;
}
function TypeSummary({ groups, labels }: { groups: PerformanceGroup[]; labels: Labels }) {
  const largest = Math.max(0, ...groups.map((group) => group.engaged));
  return <div className={styles.typeList}>{groups.map((group) => <div className={styles.typeItem} key={group.group}><div><strong>{labels.groups[group.group]}</strong><b>{group.engaged.toLocaleString()}</b></div>{largest >= 20 && <div className={styles.typeBar} aria-hidden="true"><i style={{ width: `${group.engaged / largest * 100}%` }} /></div>}<p>{group.itemCount} {group.itemCount === 1 ? "page" : "pages"} · Median {duration(group.medianAttention)}</p></div>)}</div>;
}
export function ContentPerformance({ trends, journeyQuery, audience, data, range, titles, editLinks, journeyPage, reporting = [] }: Props) {
  const byKey = new Map(trends?.map(row => [row.contentType + ":" + row.pageKey, row]));
  const labels = reportingLabels(reporting);
  const { groups, selectedGroup, page, pageSize, total } = data;
  const pages = Math.ceil(total / pageSize);
  return <section className={styles.section} id="content-performance" aria-labelledby="content-performance-title">
    <div className={styles.layout}>
      <div className={styles.panel}>
        <header className={styles.header}><h2 id="content-performance-title">Content performance</h2><p>Selected sessions · ranked by engaged sessions within each type</p></header>
        <div className={styles.tabletTypes}><TypeSummary groups={groups} labels={labels} /></div>
        {selectedGroup && <div className={styles.filterInfo}><Link href={href(range, null, 1, journeyPage, audience, journeyQuery)}>← All content types</Link><span>{labels.groups[selectedGroup]} · page {page} of {Math.max(1, pages)}</span></div>}
        {groups.length ? <>
          <div className={styles.desktopRows}><div className={styles.columns}><span>Title</span><span>Sessions</span><span>Engaged</span><span>Attention</span><span>High intent</span><span>Contribution rate</span><span /></div>{groups.map((group) => <GroupRows byKey={byKey} journeyQuery={journeyQuery} audience={audience} key={group.group} group={group} titles={titles} editLinks={editLinks} range={range} journeyPage={journeyPage} selected={Boolean(selectedGroup)} labels={labels} />)}</div>
          <div className={styles.mobileRows}>{groups.map((group, index) => <details className={styles.mobileGroup} key={group.group} open={index === 0 || Boolean(selectedGroup)}><summary><span><strong>{labels.groups[group.group]}</strong><small>{group.engaged} engaged sessions · median {duration(group.medianAttention)}</small></span><ExpandIcon /></summary>{group.items.map((item) => <Item trend={byKey.get(item.group + ":" + item.pageKey)} key={item.pageKey} item={item} titles={titles} editLinks={editLinks} range={range} peers={group.items} labels={labels} />)}{!selectedGroup && group.itemCount > group.items.length && <Link className={styles.more} href={href(range, group.group, 1, journeyPage, audience, journeyQuery)}>View all {group.itemCount} pages →</Link>}</details>)}</div>
          {selectedGroup && pages > 1 && <nav className={styles.pagination} aria-label={`${labels.groups[selectedGroup]} performance pages`}><span>Page {page} of {pages}</span><div>{page > 1 && <Link href={href(range, selectedGroup, page - 1, journeyPage, audience, journeyQuery)}>← Previous</Link>}{page < pages && <Link href={href(range, selectedGroup, page + 1, journeyPage, audience, journeyQuery)}>Next →</Link>}</div></nav>}
        </> : <EmptyState variant="inline" headingLevel="h3" title="No matching page sessions for this period" description="Try a longer period or a different audience." />}
        <p className={styles.note}>High intent includes sessions that qualified before visiting a page. Contribution rate counts direct and assisted intent as a share of eligible sessions. A dash means fewer than 20 eligible sessions.</p>
      </div>
      {groups.length > 0 && <aside className={styles.typePanel} aria-label="Content performance by type"><header><h3>By content type</h3><span>Engaged sessions</span></header><TypeSummary groups={groups} labels={labels} /><p>A session can appear in more than one type. Median attention is per page session.</p></aside>}
    </div>
  </section>;
}
