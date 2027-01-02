import { readActionableInsights } from "@/lib/actionableInsights";
import { ActionableInsights } from "@/components/admin/EngagementOverview/ActionableInsights";
import { readSegmentTrends } from "@/lib/segmentTrends";
import { parseJourneyFilters } from "@/lib/journeyStages";
import Link from "next/link";
import { db } from "@/lib/db";
import { listSubmissions } from "@/lib/submissions";
import { DashboardGreeting } from "@/components/admin/DashboardGreeting/DashboardGreeting";
import { CountingDetails } from "@/components/admin/EngagementOverview/CountingDetails";
import { CvActivity } from "@/components/admin/EngagementOverview/CvActivity";
import { EngagementOverview } from "@/components/admin/EngagementOverview/EngagementOverview";
import { ContentPerformance } from "@/components/admin/ContentPerformance/ContentPerformance";
import { VisitorJourneys } from "@/components/admin/VisitorJourneys/VisitorJourneys";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { readContentPerformance } from "@/lib/contentPerformance";
import { audiences, readEngagementOverview } from "@/lib/engagementOverview";
import { AcquisitionPanel } from "@/components/admin/EngagementOverview/AcquisitionPanel";
import { readAcquisitionPerformance } from "@/lib/acquisitionPerformance";
import { ConversionPanel } from "@/components/admin/EngagementOverview/ConversionPanel";
import { readConversionAttribution } from "@/lib/conversionAttribution";
import { readIntentEnquiryRates } from "@/lib/intentEnquiryRates";
import { readDropOff } from "@/lib/dropOff";
import { DropOffPanel } from "@/components/admin/EngagementOverview/DropOffPanel";
import { readHighIntent } from "@/lib/highIntent";
import { HighIntentPanel } from "@/components/admin/EngagementOverview/HighIntentPanel";
import { SegmentedLinks } from "@/components/admin/SegmentedToggle/SegmentedToggle";
import { readCvMetrics } from "@/lib/cvMetrics";
import { publishedCv } from "@/lib/cvPublication";
import { getEngagementDashboardData, type EngagementRange } from "@/lib/analytics";
import { ukDateTimeValue } from "@/lib/dateUtils";
import styles from "./dashboard-home.module.css";
import { installedExtensions } from "@/platform/extensions/installed";
import { dashboardContentLabels, dashboardContentSummaries } from "@/platform/extensions/dashboardContent";
import { readReporting } from "@/platform/extensions/reporting";
import { isValidSlug, metadataIssues, stripMarkup } from "@/lib/dashboardContentChecks";

export const dynamic = "force-dynamic";

export default async function AdminHomePage({ searchParams }: { searchParams?: Promise<{ audience?: string; range?: string; contentType?: string | string[]; contentPage?: string | string[]; journeyStage?: string | string[]; journeySignal?: string | string[]; journeyPage?: string | string[] }> }) {
  const query = searchParams ? await searchParams : {};
  const insightsAvailable = () => installedExtensions.some((extension) => extension.id === "insights" && extension.isEnabled());
  const rawRange = Array.isArray(query.range) ? query.range[0] : query.range;
  const range: EngagementRange = ["7d", "30d", "90d", "all"].includes(rawRange || "") ? rawRange as EngagementRange : "30d";
  const audience = query.audience === "likely_human" || query.audience === "uncertain" ? query.audience : "combined";
  const periodParams = range === "all" ? [] : ["-" + range.slice(0, -1) + " days"];
  const inbox = db.prepare(`SELECT COUNT(*) AS accepted, COUNT(CASE WHEN emailed=1 THEN 1 END) AS sent,
    COUNT(CASE WHEN emailed=0 AND email_error IS NOT NULL THEN 1 END) AS failed
    FROM submissions WHERE blocked=0 ${periodParams.length ? "AND created_at>=datetime('now',?)" : ""}`).get(...periodParams) as { accepted: number; sent: number; failed: number };
  const reportTime = new Date();
  const journeyFilters = parseJourneyFilters(query.journeyStage, query.journeySignal);
  const journeyParams = new URLSearchParams();
  for (const stage of journeyFilters.stages) journeyParams.append("journeyStage", stage);
  for (const signal of journeyFilters.signals) journeyParams.append("journeySignal", signal);
  const journeyQuery = journeyParams.size ? "&" + journeyParams.toString() : "";
  const engagement = getEngagementDashboardData(range, { journeyFilters, now: reportTime, audience, contentPage: parsePageNumber(query.contentPage), journeyPage: parsePageNumber(query.journeyPage) });
  const overview = readEngagementOverview(db, range, reportTime, audience);
  const trends = readSegmentTrends(db, range, audience, reportTime);
  const acquisition = readAcquisitionPerformance(db, range, audience, reportTime);
  const insightReport = readActionableInsights(db, installedExtensions, range, audience, reportTime, acquisition);
  const conversion = readConversionAttribution(db, range, audience, reportTime);
  const validation = readIntentEnquiryRates(db, range, audience, reportTime);
  const dropOff = readDropOff(db, range, audience, reportTime);
  const intent = readHighIntent(db, range, audience, reportTime);
  const cv = readCvMetrics(db, range, publishedCv()?.purposes ?? [], audience);
  const requestedType = Array.isArray(query.contentType) ? query.contentType[0] : query.contentType;
  const rawPerformance = readContentPerformance(db, range, { now: reportTime, audience, group: !insightsAvailable() && requestedType === "article" ? undefined : requestedType, page: parsePageNumber(query.contentPage) });
  const contentPerformance = insightsAvailable() ? rawPerformance : { ...rawPerformance, groups: rawPerformance.groups.filter((group) => group.group !== "article") };
  const periodLabel = range === "all" ? "All time" : `Last ${range.slice(0, -1)} days`;
  const trackingStartLabel = overview.trackingStart
    ? new Date(`${overview.trackingStart.replace(" ", "T")}Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "Not started";
  const earlySample = overview.current.sessions < 20;
  const caseStudies = db.prepare("SELECT id, slug, title, description, body, tags, thumbnail_image, cover_image, published, body_draft_enabled, meta_title, meta_description, canonical_url, og_image FROM case_studies ORDER BY id DESC").all() as Array<{ id: number; slug: string; title: string; description: string; body: string; tags: string; thumbnail_image: string; cover_image: string; published: number; body_draft_enabled: number; meta_title: string; meta_description: string; canonical_url: string; og_image: string }>;
  const extensionLabels = dashboardContentLabels(db, installedExtensions);
  const reporting = readReporting(db);
  const contentTitles = Object.fromEntries([...caseStudies.map((item) => [`/work/${item.slug}`, item.title]), ...extensionLabels.map((item) => [item.path, item.title])]);
  const contentEditLinks = Object.fromEntries([...caseStudies.map((item) => [`/work/${item.slug}`, `/admin/case-studies/${item.id}`]), ...extensionLabels.filter((item) => item.editHref).map((item) => [item.path, item.editHref!])]);
  const submissions = listSubmissions();
  const recentSubmissions = submissions.slice(0, 5);
  const olderSubmissions = submissions.slice(5);
  const publishedCaseStudies = caseStudies.filter((item) => item.published).length;
  const draftCaseStudies = caseStudies.filter((item) => !item.published).length;
  const now = ukDateTimeValue();
  const extensionSummaries = dashboardContentSummaries(db, installedExtensions, now);
  const contentChecks: Array<{ label: string; detail: string; href: string; group: "Publishing" | "Essentials" | "Metadata" }> = [];
  for (const item of caseStudies) {
    const href = `/admin/case-studies/${item.id}`;
    const title = item.title.trim() || `Case study ${item.id}`;
    if (!item.published) contentChecks.push({ label: title, detail: "Draft · review and publish when ready", href, group: "Publishing" });
    if (item.body_draft_enabled) contentChecks.push({ label: title, detail: "Unpublished body draft · review before publishing", href, group: "Publishing" });
    if (!item.title.trim()) contentChecks.push({ label: title, detail: "Missing title", href, group: "Essentials" });
    if (!item.slug.trim() || !isValidSlug(item.slug)) contentChecks.push({ label: title, detail: "Missing or invalid page slug", href, group: "Essentials" });
    if (!item.description.trim()) contentChecks.push({ label: title, detail: "Missing summary", href, group: "Essentials" });
    if (!stripMarkup(item.body)) contentChecks.push({ label: title, detail: "Missing case-study content", href, group: "Essentials" });
    if (!item.thumbnail_image.trim()) contentChecks.push({ label: title, detail: "Missing thumbnail image", href, group: "Essentials" });
    if (!item.tags.trim()) contentChecks.push({ label: title, detail: "No service or topic tags", href, group: "Essentials" });
    contentChecks.push(...metadataIssues({ title: item.title, metaTitle: item.meta_title, metaDescription: item.meta_description, sourceDescription: item.description, canonicalUrl: item.canonical_url, ogImage: item.og_image, thumbnail: item.thumbnail_image, cover: item.cover_image }).map((detail) => ({ label: title, detail, href, group: "Metadata" as const })));
  }
  contentChecks.push(...extensionSummaries.flatMap((summary) => summary.checks));
  const visibleContentChecks = contentChecks.slice(0, 5);
  const remainingContentChecks = contentChecks.slice(5);

  return <div className={styles.dashboard}>
    <div className={styles.header}>
      <div><p className="label-eyebrow" style={{ color: "var(--text-accent)" }}>Content control centre</p><DashboardGreeting /></div>
      <div className={styles.headerCoverage} aria-label="Engagement data coverage">
        <div className={styles.headerCoverageItem}><span>Engagement period</span><strong>{periodLabel}</strong></div>
        <div className={styles.headerCoverageItem}><span>First tracked session</span><strong>{trackingStartLabel}</strong></div>
        <div className={`${styles.headerCoverageItem} ${earlySample ? styles.headerSampleEarly : styles.headerSampleReady}`}><span>Engagement sample</span><strong>{earlySample ? `Early · ${overview.current.sessions} sessions` : `${overview.current.sessions} sessions`}</strong></div>
      </div>
    </div>
    <section className={styles.engagementPanel} aria-label="Session analytics">
      <div className={styles.analyticsFilters}>
        <nav className={styles.rangeTabs} aria-label="Engagement date range">{(["7d", "30d", "90d", "all"] as EngagementRange[]).map((value) => <Link key={value} href={`/admin?range=${value}&audience=${audience}${journeyQuery}`} aria-current={range === value ? "page" : undefined} className={range === value ? styles.rangeActive : undefined}>{value === "all" ? "All time" : `Last ${value.slice(0, -1)} days`}</Link>)}</nav>
        <SegmentedLinks label="Session audience" selected={audience} options={Object.entries(audiences).map(([value, label]) => ({
          value, label, href: `/admin?range=${range}&audience=${value}${journeyQuery}`,
        }))} />
      </div>
      <p className={styles.coverageNote}>All analytics use sessions started in this period. Published and draft counts are all-time totals.</p>
      <HighIntentPanel trend={trends.totals} data={intent} period={periodLabel} audience={audiences[audience]} />
      <EngagementOverview trend={trends.totals} data={overview} range={range} />
      <CountingDetails>
        <p><strong>Sessions.</strong> A session follows one browser tab. New visits start a fresh session after 30 minutes without activity. Earlier sessions retain their original boundaries. The audience filter applies across all reports. Of the sessions in this range, {engagement.counts.uncertain} remain uncertain and {engagement.counts.likelyBot + engagement.counts.verifiedBot} are classified as automation ({engagement.counts.verifiedBot} verified, {engagement.counts.likelyBot} likely). Classification is a best-effort estimate, not identity verification.</p>
        <p><strong>Enquiries.</strong> The overview counts accepted forms linked to selected sessions. Email status is tracked separately. Across all submissions received in this period, excluding blocked forms, {inbox.accepted} were accepted, {inbox.sent} notifications sent and {inbox.failed} failed. These inbox totals include unlinked submissions.</p>
        <p><strong>Comparisons.</strong> Bars show the selected period from left to right, daily or monthly for all time. Gaps mean missing or insufficient observations. Each chart uses its own scale. Changes compare the preceding equal period. Counts use percent change and rates use percentage points (pp). Both periods need 20 sessions per group and 20 occurrences per count or 20 observations per rate denominator. Incomplete history, changed tracking rules or a day without recorded sessions hide comparisons.</p>
        <p><strong>Engagement levels.</strong> New sessions require attentive activity or a meaningful action for exploration; page count and scroll alone do not qualify. Engaged and deep levels combine attentive time with page-type-specific signals. Older sessions retain their original classifications, which used different exploration rules. These levels indicate evidence, not proof that all content was read.</p>
        <p><strong>Attention and scroll.</strong> Attentive active time accrues while a tab is visible and focused after recent user input. Scroll reach is the deepest page position recorded; 100% means the page end was reached, not that it was fully consumed.</p>
        <p><strong>Journeys and portfolio exploration.</strong> Journey elapsed time spans the first to last recorded event and can include inactive gaps; attentive active time sums the page measurements. {engagement.counts.portfolioExplorers} sessions in this range visited three or more content types (portfolio explorers).</p>
        <p><strong>Coverage.</strong> {overview.trackingStart ? `Engagement tracking has data since ${new Date(`${overview.trackingStart.replace(" ", "T")}Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}; older visits have no attention or depth data.` : "No engagement sessions are available yet. New metrics begin after tracking is deployed; older visits have no attention or depth data."} Browser-side tracking cannot observe crawlers that do not run site scripts.</p>
      </CountingDetails>
    </section>
    <ActionableInsights report={insightReport} audience={audiences[audience]} period={periodLabel} reporting={reporting} />
    <ContentPerformance trends={trends.content} journeyQuery={journeyQuery} audience={audience} data={contentPerformance} range={range} titles={contentTitles} editLinks={contentEditLinks} journeyPage={engagement.journeyPage} reporting={reporting} />
    <CvActivity trend={trends.totals} data={cv} period={periodLabel} />
    <VisitorJourneys filters={journeyFilters} audience={audience} journeys={engagement.journeys} total={engagement.journeyTotal} page={engagement.journeyPage} pageSize={engagement.journeyPageSize} range={range} contentType={contentPerformance.selectedGroup} contentPage={contentPerformance.page} titles={contentTitles} reporting={reporting} />
    <DropOffPanel data={dropOff} period={periodLabel} audience={audiences[audience]} titles={contentTitles} reporting={reporting} />
    <ConversionPanel validation={validation} trend={trends.totals} data={conversion} period={periodLabel} audience={audiences[audience]} titles={contentTitles} reporting={reporting} />
    <AcquisitionPanel trends={trends} data={acquisition} period={periodLabel} audience={audiences[audience]} />
    <section className={`${styles.panel} ${styles.actionQueue}`} aria-labelledby="action-queue">
      <div className={styles.panelHeader}><h2 id="action-queue" className="heading-03">Needs attention</h2><span className={styles.panelNote}>Publishing, content quality, metadata and incoming submissions</span></div>
      <div className={styles.actionQueueGrid}>
        <div className={styles.actionQueueColumn}>
          <div className={styles.queueColumnHeader}><h3 className="heading-04">Content to review</h3><span className="label-small">{contentChecks.length}</span></div>
          <p className={styles.coverageNote}>{insightsAvailable() ? "Drafts and scheduled articles, missing essentials, and metadata that needs correction." : "Drafts, missing essentials, and metadata that needs correction."}</p>
          {contentChecks.length ? <>
            {visibleContentChecks.map((item, index) => <Link key={`${item.href}-${item.group}-${item.detail}-${index}`} href={item.href} className={styles.attentionRow}><span className={styles.alert} aria-hidden="true">!</span><span><strong>{item.label}</strong><small className={styles.attentionDetail}>{item.group} · {item.detail}</small></span><span className={styles.attentionAction}>Fix →</span></Link>)}
            {remainingContentChecks.length > 0 && <details className={styles.queueMore}><summary>Show {remainingContentChecks.length} more items <span className={styles.disclosureIcon} aria-hidden="true" /></summary>{remainingContentChecks.map((item, index) => <Link key={`${item.href}-${item.group}-${item.detail}-${index + 5}`} href={item.href} className={styles.attentionRow}><span className={styles.alert} aria-hidden="true">!</span><span><strong>{item.label}</strong><small className={styles.attentionDetail}>{item.group} · {item.detail}</small></span><span className={styles.attentionAction}>Fix →</span></Link>)}</details>}
          </> : <EmptyState variant="inline" headingLevel="h4" showIcon={false} title="No content issues found" description="The current checks found no publishing, essential-content or metadata issues." />}
        </div>
        <div className={styles.actionQueueColumn}>
          <div className={styles.queueColumnHeader}><h3 className="heading-04">Recent submissions</h3><Link href="/admin/submissions" className={styles.queueViewAll}>View all {submissions.length}<span aria-hidden="true">→</span></Link></div>
          {recentSubmissions.length ? <>
            {recentSubmissions.map((submission) => <Link key={submission.id} href={`/admin/submissions?category=${submission.emailed ? "submitted" : "failed"}#submission-${submission.id}`} className={styles.submissionRow}><span className={styles.submissionMeta}><strong>{submission.name}</strong><time>{formatSubmissionDate(submission.created_at)}</time></span><span className={styles.submissionMessage}>{submission.message}</span><small className={styles.attentionAction}>Review submission →</small></Link>)}
            {olderSubmissions.length > 0 && <details className={styles.queueMore}><summary>Show {olderSubmissions.length} earlier submissions <span className={styles.disclosureIcon} aria-hidden="true" /></summary>{olderSubmissions.map((submission) => <Link key={submission.id} href={`/admin/submissions?category=${submission.emailed ? "submitted" : "failed"}#submission-${submission.id}`} className={styles.submissionRow}><span className={styles.submissionMeta}><strong>{submission.name}</strong><time>{formatSubmissionDate(submission.created_at)}</time></span><span className={styles.submissionMessage}>{submission.message}</span><small className={styles.attentionAction}>Review submission →</small></Link>)}</details>}
          </> : <EmptyState variant="inline" headingLevel="h4" title="No contact submissions yet" description="New submissions will appear here." />}
        </div>
      </div>
    </section>
    <section className={styles.dashboardSection} aria-labelledby="general-metrics"><SectionHeading id="general-metrics" title="Content status · all time" /><div className={styles.stats}><ContentStat href="/admin/case-studies" value={publishedCaseStudies} label="Published case studies" />{extensionSummaries.flatMap((summary) => summary.stats.filter((stat) => stat.kind === "published")).map((stat) => <ContentStat key={stat.href} {...stat} />)}<ContentStat href="/admin/case-studies?status=draft" value={draftCaseStudies} label="Draft case studies" />{extensionSummaries.flatMap((summary) => summary.stats.filter((stat) => stat.kind === "draft")).map((stat) => <ContentStat key={stat.href} {...stat} />)}</div></section>
  </div>;
}

function SectionHeading({ id, title }: { id: string; title: string }) { return <h2 id={id} className={styles.sectionHeading}>{title}</h2>; }
function parsePageNumber(value?: string | string[]) { const number = Number(Array.isArray(value) ? value[0] : value); return Number.isSafeInteger(number) && number > 0 ? Math.min(number, 1_000_000) : 1; }
function formatSubmissionDate(value: string) { const timestamp = value.includes("T") ? value : `${value.replace(" ", "T")}Z`; return new Date(timestamp).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
function ContentStat({ href, value, label, detail }: { href: string; value: number; label: string; detail?: string }) { return <Link href={href} className={styles.stat}><span className={styles.statValue}>{value}</span><span className="body-small">{label}</span>{detail && <span className={styles.statDetail}>{detail}</span>}</Link>; }
