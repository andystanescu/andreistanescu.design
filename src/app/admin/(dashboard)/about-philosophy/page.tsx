import Link from "next/link";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { getAllPhilosophyItemsAdmin } from "@/lib/about";
import { ReorderableList } from "@/components/admin/ReorderableList/ReorderableList";
import { AboutAdminHeader } from "@/components/admin/AboutAdminHeader/AboutAdminHeader";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { Button } from "@/components/Button/Button";
import styles from "../admin.module.css";

export const dynamic = "force-dynamic";

export default function AdminAboutPhilosophyPage() {
  const items = getAllPhilosophyItemsAdmin();

  return (
    <>
      <AboutAdminHeader active="/admin/about-philosophy" />
      <div className={styles.contentTitleRow}>
        <p className="heading-02">Philosophy</p>
        <Link href="/admin/about-philosophy/new" className={styles.newLink}>New item</Link>
      </div>
      <p className={`body-small ${styles.helper}`}>
        The 4 items shown in the About page&apos;s Philosophy section. Drag to
        reorder, or use the arrows.
      </p>

      {items.length === 0 ? (
        <EmptyState variant="inline" title="No philosophy items yet" description="Add a principle to show it on the About page." action={<Button variant="link" href="/admin/about-philosophy/new">New item</Button>} />
      ) : (
        <ReorderableList
          className={styles.list}
          itemClassName={styles.listItem}
          reorderUrl="/api/admin/about-philosophy/reorder"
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
                  <form action={`/api/admin/about-philosophy/${item.id}/move`} method="POST">
                    <input type="hidden" name="direction" value="up" />
                    <button type="submit" disabled={index === 0} aria-label="Move up"><AdminIcon name="direction-arrow-up" /></button>
                  </form>
                  <form action={`/api/admin/about-philosophy/${item.id}/move`} method="POST">
                    <input type="hidden" name="direction" value="down" />
                    <button
                      type="submit"
                      disabled={index === items.length - 1}
                      aria-label="Move down"
                    ><AdminIcon name="direction-arrow-down" /></button>
                  </form>
                  <Link href={`/admin/about-philosophy/${item.id}`} className={styles.editLink}>
                    <AdminIcon name="action-edit" /><span className={styles.srOnly}>Edit philosophy item</span>
                  </Link>
                  <form
                    action={`/api/admin/about-philosophy/${item.id}/delete`}
                    method="POST"
                    className={styles.deleteForm}
                  >
                    <button type="submit" className={styles.deleteButton} aria-label="Delete philosophy item" title="Delete philosophy item">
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
