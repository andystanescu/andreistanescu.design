import type { DatabaseSync } from "node:sqlite";
import type { PlatformExtension, OpportunityInventory } from "../platform/extensions/contract";
import { caseInventory } from "./database/migrations/0014-content-availability.ts";
import { insightWindow, type InsightWindow } from "./insightWindow.ts";
import { ukDateTimeValue } from "./dateUtils.ts";
import type { Audience, OverviewRange } from "./engagementOverview.ts";
import { evaluateInsight, insightRules, type InsightContext, type InsightEvidence } from "./insightRules.ts";

type Page = ReturnType<OpportunityInventory["pages"]>[number] & { contentType: string; since: number };
type Visit = {
  session: string; page: string; type: string; previous: number; engaged: number;
  eligible: number; contributed: number;
};

function inventory(db: DatabaseSync, extensions: readonly PlatformExtension[], start: number, earlier: number) {
  const pages = new Map<string, Page>();
  const history = db.prepare("SELECT item_id, unixepoch(observed_since)*1000 AS since FROM content_availability WHERE owner=?");
  const change = db.prepare("SELECT value FROM settings WHERE key=?");
  const currentUK = ukDateTimeValue(new Date(start));
  const earlierUK = ukDateTimeValue(new Date(earlier));
  function include(source: OpportunityInventory, enabledSince = 0) {
    const rows = history.all(source.table) as { item_id: number; since: number | null }[];
    const dates = new Map(rows.map(row => [row.item_id, row.since]));
    for (const page of source.pages(db)) {
      const observed = dates.get(page.id);
      if (observed == null) continue;
      if (page.scheduledAt && (!Number.isFinite(Date.parse(page.scheduledAt)) || page.scheduledAt > currentUK)) continue;
      const since = Math.max(observed, enabledSince, page.scheduledAt && page.scheduledAt > earlierUK ? start : 0);
      if (since <= start) pages.set(page.path, { ...page, contentType: source.contentType, since });
    }
  }
  include(caseInventory);
  for (const extension of extensions) {
    if (!extension.opportunityInventory || !extension.isEnabled()) continue;
    const saved = change.get("extension_last_change_" + extension.id) as { value: string } | undefined;
    let enabledSince = 0;
    if (saved) {
      try {
        const state = JSON.parse(saved.value);
        if (state.action !== "enabled" || !Number.isFinite(Date.parse(state.at))) continue;
        enabledSince = Date.parse(state.at);
      } catch { continue; }
    }
    include(extension.opportunityInventory, enabledSince);
  }
  return pages;
}

function sample() {
  return { sessions: 0, successes: 0 };
}

function cohort(pages: Page[]) {
  const pooled = sample();
  const members = pages.map(page => ({ page, subject: sample(), pooledSuccesses: 0 }));
  const lookup = new Map(members.map(item => [item.page.path, item]));
  // Rows arrive in session order. A peer success on any page must be removed
  // from the reference even if the subject page itself had no success.
  let session: string | undefined;
  const touched: typeof members = [];
  let success = false;
  function flush() {
    if (!touched.length) return;
    pooled.sessions++;
    pooled.successes += Number(success);
    for (const item of touched) {
      item.pooledSuccesses += Number(success);
    }
    touched.length = 0;
    success = false;
  }
  function record(row: Visit, positive: number) {
    const item = lookup.get(row.page);
    if (!item) return;
    if (row.session !== session) flush();
    session = row.session;
    touched.push(item);
    item.subject.sessions++;
    item.subject.successes += positive;
    success ||= Boolean(positive);
  }
  function finish() {
    flush();
    const ordered = members.sort((a,b) => a.subject.sessions - b.subject.sessions);
    const peers = members.length - 1;
    return new Map(ordered.map(({page,subject,pooledSuccesses}, index) => {
      const reach = (i: number) => ordered[i < index ? i : i+1].subject.sessions;
      const medianPeerSessions = peers > 0 ? (reach(Math.floor((peers-1)/2)) + reach(Math.floor(peers/2))) / 2 : 0;
      const reference = { sessions: pooled.sessions - subject.sessions, successes: pooled.successes - pooledSuccesses };
      return [page.path, { subject, reference, peers, medianPeerSessions }];
    }));
  }
  return { record, finish };
}

function compare(pages: Page[], earlier: number) {
  const stable = pages.filter(page => page.since <= earlier);
  const engagement = cohort(pages);
  const current = cohort(stable);
  const previous = cohort(stable);
  function record(row: Visit) {
    if (!row.previous) engagement.record(row, row.engaged);
    if (row.eligible) (row.previous ? previous : current).record(row, row.contributed);
  }
  function results(context: InsightContext) {
    const reach = engagement.finish(), recent = current.finish(), prior = previous.finish();
    return pages.flatMap(({path, title, contentType}) => {
      const pair = reach.get(path)!;
      const candidates: Extract<InsightEvidence, { peers: number }>[] = (["weakEngagement", "underexposedContent"] as const)
        .map(rule => ({ rule, ...pair }));
      const now = recent.get(path), before = prior.get(path);
      if (now && before) candidates.push({
        rule: "enquiryContribution", ...now, previous: before,
      });
      return candidates.flatMap(candidate => {
        const result = evaluateInsight(context, candidate);
        return result.eligible ? [{path, title, contentType, ...result}] : [];
      });
    });
  }
  return { record, results };
}

export function readContentOpportunities(db: DatabaseSync, extensions: readonly PlatformExtension[],
  range: OverviewRange, audience: Audience = "combined", now = new Date()) {
  const window = insightWindow(db, range, audience, now);
  return window ? contentOpportunities(db, extensions, window) : [];
}

export function contentOpportunities(db: DatabaseSync, extensions: readonly PlatformExtension[], window: InsightWindow) {
  const { timeline, boundary, currentStart, previousStart, context } = window;
  const pages = inventory(db, extensions, currentStart, previousStart);
  const grouped = new Map<string, Page[]>();
  const key = (page: Page) => page.contentType + ":" + page.protected;
  for (const page of pages.values()) {
    const group = grouped.get(key(page)) ?? [];
    group.push(page);
    grouped.set(key(page), group);
  }
  const groups = new Map(Array.from(grouped).filter(([,items]) => items.length > insightRules.minimumPeers)
    .map(([name,items]) => [name,compare(items, previousStart)]));
  if (!groups.size) return [];

  const visits = db.prepare(`${timeline.sql}, views AS (
    SELECT session_id,page_key,MIN(id) AS viewed FROM events WHERE event_type='page_view' GROUP BY session_id,page_key
  )
  SELECT p.session_id AS session, p.page_key AS page, p.content_type AS type,
    s.started_at<datetime(?) AS previous, p.engagement_level IN ('engaged','deep') AS engaged,
    v.viewed IS NOT NULL AS eligible, COALESCE(v.viewed<o.first_enquiry,0) AS contributed
  FROM selected a JOIN engagement_sessions s USING(session_id) JOIN engagement_pages p USING(session_id)
  LEFT JOIN views v ON v.session_id=p.session_id AND v.page_key=p.page_key
  LEFT JOIN outcomes o ON o.session_id=p.session_id
  ORDER BY p.session_id`).iterate(...timeline.params, boundary) as IterableIterator<Visit>;
  for (const row of visits) {
    const page = pages.get(row.page);
    if (page && page.contentType === row.type) groups.get(key(page))?.record(row);
  }
  return Array.from(groups.values()).flatMap(group => group.results(context))
    .sort((a,b) => a.path.localeCompare(b.path) || a.rule.localeCompare(b.rule));
}
