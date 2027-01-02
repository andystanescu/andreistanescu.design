import Link from "next/link";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { ReorderableList } from "@/components/admin/ReorderableList/ReorderableList";
import { ExperienceVisibility } from "@/components/admin/ExperienceForm/ExperienceVisibility";
import { getAllExperiencesAdmin, getSection } from "@/lib/about";
import { AboutAdminHeader } from "@/components/admin/AboutAdminHeader/AboutAdminHeader";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import { Button } from "@/components/Button/Button";
import styles from "../admin.module.css";

export const dynamic = "force-dynamic";

export default function AdminAboutExperiencesPage() {
  const experiences = getAllExperiencesAdmin();
  const section = getSection("before_conscept");
  return (
    <>
      <AboutAdminHeader active="/admin/about-experiences" />
      <div className={styles.contentTitleRow}>
        <p className="heading-02">Before ConScept</p>
        <Link href="/admin/about-experiences/new" className={styles.newLink}>New experience</Link>
      </div>
      {section && (
        <form className={styles.form} action="/api/admin/about/before_conscept" method="POST">
          <input type="hidden" name="return_tab" value="experiences" />
          <label className={styles.field}>
            <span className="label-small">Eyebrow</span>
            <input name="eyebrow" defaultValue={section.eyebrow} className={styles.input} />
          </label>
          <label className={styles.field}>
            <span className="label-small">Title</span>
            <input name="headline" defaultValue={section.headline} required className={styles.input} />
          </label>
          <input type="hidden" name="description" value={section.description} />
          <input type="hidden" name="visible" value={section.visible ? "on" : ""} />
          <div className={styles.formActions}>
            <Link href="/admin/about-experiences" className={styles.tertiaryButton}>Cancel</Link>
            <button type="submit" className={styles.submit}>Save section</button>
          </div>
        </form>
      )}
      {experiences.length === 0 ? <EmptyState variant="inline" title="No experiences yet" description="Add experience to the About page and CV." action={<Button variant="link" href="/admin/about-experiences/new">New experience</Button>} /> : (
        <ReorderableList
          className={`${styles.list} ${styles.contentCardList}`}
          itemClassName={styles.listItem}
          items={experiences.map(item => ({
            id: String(item.id),
            editHref: `/admin/about-experiences/${item.id}`,
            node: <>
              <div className={styles.listItemMeta}>
                <p className="body-default">{item.job_title} — {item.company_name}</p>
                <p className="body-small">{item.start_date} — {item.end_date || "Present"}</p>
              </div>
              <div className={styles.listItemActions}>
                <Link href={`/admin/about-experiences/${item.id}`} className={styles.editLink} aria-label={`Edit ${item.job_title} at ${item.company_name}`} title="Edit experience"><AdminIcon name="action-edit" /></Link>
                <form action={`/api/admin/about-experiences/${item.id}/delete`} method="POST" className={styles.deleteForm}>
                  <button type="submit" className={styles.deleteButton} aria-label="Delete experience" title="Delete experience"><AdminIcon name="action-delete" /></button>
                </form>
                <ExperienceVisibility id={item.id} visible={Boolean(item.published)} label={`Show ${item.job_title} at ${item.company_name} on About`} />
              </div>
            </>,
          }))}
        />
      )}
    </>
  );
}
