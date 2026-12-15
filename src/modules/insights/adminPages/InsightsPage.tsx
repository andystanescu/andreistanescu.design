import Link from "next/link";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { SegmentedToggle } from "@/components/admin/SegmentedToggle/SegmentedToggle";
import { db } from "@/lib/db";
import type { Insight } from "@/modules/insights/insights";
import { ReorderableList } from "@/components/admin/ReorderableList/ReorderableList";
import { AdminTabs } from "@/components/admin/AdminTabs/AdminTabs";
import { ContentStatusFilter } from "@/components/admin/ContentStatusFilter/ContentStatusFilter";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { Button } from "@/components/Button/Button";
import { INSIGHTS_TABS } from "@/app/admin/(dashboard)/adminTabs";
import styles from "@/app/admin/(dashboard)/admin.module.css";
import { ukDateTimeValue } from "@/lib/dateUtils";

export default async function AdminInsightsPage({ searchParams }: { searchParams: Promise<{ status?: string | string[] }> }) {
  const query = await searchParams;
  const status = query.status === "draft" ? "draft" : "published";
  const now = ukDateTimeValue();
  const allInsights = db
    .prepare("SELECT * FROM insights ORDER BY position ASC, id ASC")
    .all() as Insight[];
  const drafts = allInsights.filter((insight) => !insight.published);
  const published = allInsights.filter((insight) => Boolean(insight.published));
  const insights = status === "draft" ? drafts : published;

  return (
    <>
      <div className={styles.pageHeaderGroup}>
      <div className={styles.pageHeader}><h1 className="heading-01">Insights</h1><Link href="/admin/insights/new" className={styles.newLink}>New article</Link></div>
      <AdminTabs embedded tabs={INSIGHTS_TABS} active="/admin/insights" />
      </div>
      <ContentStatusFilter baseHref="/admin/insights" current={status} published={published.length} drafts={drafts.length} />
      <div className={styles.toolbar}>
        <p className="heading-02">{status === "draft" ? "Draft articles" : "Published articles"}</p>
      </div>

      {insights.length === 0 ? (
        <EmptyState variant="inline" headingLevel="h2" title={status === "draft" ? "No article drafts" : "No published articles yet"} description={status === "draft" ? "New drafts will appear here." : "Latest Insights and the article listing stay empty until you publish one."} action={<Button variant="link" href="/admin/insights/new">New article</Button>} />
      ) : (
        <ReorderableList
          key={status}
          className={`${styles.list} ${styles.contentCardList}`}
          itemClassName={styles.listItem}
          reorderUrl="/api/admin/insights/reorder"
          items={insights.map((insight, index) => ({
            id: String(insight.id),
            editHref: `/admin/insights/${insight.id}`,
            node: (
              <>
                <div className={styles.listItemMeta}>
                  <p className="body-default">
                    {insight.title}
                    <span className={styles.unpublished}> — {insight.published && insight.scheduled_at && insight.scheduled_at > now ? "scheduled" : insight.published ? "published" : "draft"}</span>
                  </p>
                  <p className="body-small" style={{ color: "var(--text-tertiary)" }}>
                    /insights/{insight.slug} · {insight.published && insight.scheduled_at && insight.scheduled_at > now ? `publishes ${insight.scheduled_at.replace("T", " ")} UK time` : insight.published_at}
                  </p>
                </div>
                <div className={styles.listItemActions}>
                  {status === "published" && <form action={`/api/admin/insights/${insight.id}/move`} method="POST">
                    <input type="hidden" name="direction" value="up" />
                    <button type="submit" disabled={index === 0} aria-label="Move up"><AdminIcon name="direction-arrow-up" /></button>
                  </form>}
                  {status === "published" && <form action={`/api/admin/insights/${insight.id}/move`} method="POST">
                    <input type="hidden" name="direction" value="down" />
                    <button
                      type="submit"
                      disabled={index === insights.length - 1}
                      aria-label="Move down"
                    ><AdminIcon name="direction-arrow-down" /></button>
                  </form>}
                  <Link href={`/admin/insights/${insight.id}`} className={styles.editLink}>
                    <AdminIcon name="action-edit" />
                    <span className={styles.srOnly}>Edit article</span>
                  </Link>
                  <form
                    action={`/api/admin/insights/${insight.id}/delete`}
                    method="POST"
                    className={styles.deleteForm}
                  >
                    <button type="submit" className={styles.deleteButton} aria-label="Delete article" title="Delete article">
                      <AdminIcon name="action-delete" />
                    </button>
                  </form>
                  <form className={styles.publicationForm} action={`/api/admin/insights/${insight.id}/toggle`} method="POST">
                    <SegmentedToggle label={`Publication status for ${insight.title}`} hideLabel onLabel="Published" offLabel="Draft" defaultChecked={Boolean(insight.published)} autoSubmit />
                    <noscript><button type="submit">Change publication status</button></noscript>
                  </form>
                </div>
              </>
            ),
          }))}
        />
      )}
    </>
  );
}
