import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import Link from "next/link";
import { db } from "@/lib/db";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { ReorderableList } from "@/components/admin/ReorderableList/ReorderableList";
import { CategoryDeleteActions } from "@/components/admin/CategoryDeleteActions/CategoryDeleteActions";
import styles from "../admin.module.css";
import { insightsAvailable } from "@/lib/features";
import { getInstalledCategoryListContribution } from "@/platform/extensions/admin";

export const dynamic = "force-dynamic";

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const categories = db.prepare("SELECT id, name FROM categories ORDER BY position, id").all() as Array<{ id: number; name: string }>;
  const contribution = await getInstalledCategoryListContribution(db, categories, insightsAvailable());
  return <>
    <div className={styles.pageHeaderGroup}><div className={styles.pageHeader}><h1 className="heading-01">{contribution?.title ?? "Categories"}</h1></div>{contribution?.tabs}</div>
    <p className={`body-small ${styles.helper}`}>{contribution?.description ?? "Organise case studies using categories for your capabilities and areas of expertise."}</p>
    {error && <StatusBanner tone="error" title="The change could not be completed" focus>{error}</StatusBanner>}
    <form className={styles.form} action="/api/admin/categories" method="POST">
      <label className={styles.field}><span className="label-small">New category</span><input className={styles.input} name="name" required maxLength={120} /></label>
      <div className={styles.formActions}><button className={styles.submit} type="submit">Add category</button></div>
    </form>
    <ReorderableList className={`${styles.list} ${styles.serviceCategoryList}`} itemClassName={`${styles.listItem} ${styles.serviceCategoryItem}`} reorderUrl="/api/admin/categories/reorder" items={categories.map((category, index) => ({
      id: String(category.id),
      editHref: `/admin/categories/${category.id}`,
      node: <>
        <div className={styles.listItemMeta}><p className="body-default">{category.name}{contribution?.rows[category.id]?.badge}</p>{contribution?.rows[category.id]?.detail && <p className="body-small" style={{ color: "var(--text-tertiary)" }}>{contribution.rows[category.id].detail}</p>}</div>
        <div className={`${styles.listItemActions} ${styles.serviceCategoryActions}`}>
          {contribution?.rows[category.id]?.controls}
          <form action={`/api/admin/categories/${category.id}/move`} method="POST"><input type="hidden" name="direction" value="up" /><button type="submit" disabled={index === 0} aria-label={`Move ${category.name} up`}><AdminIcon name="direction-arrow-up" /></button></form>
          <form action={`/api/admin/categories/${category.id}/move`} method="POST"><input type="hidden" name="direction" value="down" /><button type="submit" disabled={index === categories.length - 1} aria-label={`Move ${category.name} down`}><AdminIcon name="direction-arrow-down" /></button></form>
          <Link href={`/admin/categories/${category.id}`} className={styles.editLink} aria-label={`Edit ${category.name}`} title={contribution?.rows[category.id]?.editTitle ?? "Edit category"}><AdminIcon name="action-edit" /></Link>
          <CategoryDeleteActions id={category.id} name={category.name} hasService={Boolean(contribution?.rows[category.id]?.hasService)} insightsEnabled={insightsAvailable()} />
        </div>
      </>,
    }))} />
  </>;
}
