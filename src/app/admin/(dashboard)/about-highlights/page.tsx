import Link from "next/link";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { getAllHighlightItemsAdmin } from "@/lib/about";
import { ReorderableList } from "@/components/admin/ReorderableList/ReorderableList";
import { AboutAdminHeader } from "@/components/admin/AboutAdminHeader/AboutAdminHeader";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { Button } from "@/components/Button/Button";
import styles from "../admin.module.css";

export const dynamic = "force-dynamic";

export default function AdminAboutHighlightsPage() {
  const items = getAllHighlightItemsAdmin();

  return (
    <>
      <AboutAdminHeader active="/admin/about-highlights" />
      <div className={styles.contentTitleRow}>
        <p className="heading-02">Highlights</p>
        <Link href="/admin/about-highlights/new" className={styles.newLink}>New item</Link>
      </div>
      <p className={`body-small ${styles.helper}`}>
        The 3 items shown in the About page&apos;s Highlights section. Drag to
        reorder, or use the arrows.
      </p>

      {items.length === 0 ? (
        <EmptyState variant="inline" title="No highlights yet" description="Add a highlight to show it on the About page." action={<Button variant="link" href="/admin/about-highlights/new">New item</Button>} />
      ) : (
        <ReorderableList
          className={styles.list}
          itemClassName={styles.listItem}
          reorderUrl="/api/admin/about-highlights/reorder"
          items={items.map((item, index) => ({
            id: String(item.id),
            node: (
              <>
                <div className={styles.listItemMeta}>
                  <p className="body-default">
                    {item.title}
                    {!item.published && (
                      <span className={styles.unpublished}> — unpublished</span>
                    )}
                  </p>
                </div>
                <div className={styles.listItemActions}>
                  <form action={`/api/admin/about-highlights/${item.id}/move`} method="POST">
                    <input type="hidden" name="direction" value="up" />
                    <button type="submit" disabled={index === 0} aria-label="Move up"><AdminIcon name="direction-arrow-up" /></button>
                  </form>
                  <form action={`/api/admin/about-highlights/${item.id}/move`} method="POST">
                    <input type="hidden" name="direction" value="down" />
                    <button
                      type="submit"
                      disabled={index === items.length - 1}
                      aria-label="Move down"
                    ><AdminIcon name="direction-arrow-down" /></button>
                  </form>
                  <Link href={`/admin/about-highlights/${item.id}`} className={styles.editLink}>
                    <AdminIcon name="action-edit" /><span className={styles.srOnly}>Edit highlight</span>
                  </Link>
                  <form
                    action={`/api/admin/about-highlights/${item.id}/delete`}
                    method="POST"
                    className={styles.deleteForm}
                  >
                    <button type="submit" className={styles.deleteButton} aria-label="Delete highlight" title="Delete highlight">
                      <AdminIcon name="action-delete" />
                    </button>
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
