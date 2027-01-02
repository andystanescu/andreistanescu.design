import { AdminContentTabs } from "../AdminContentTabs/AdminContentTabs";
import local from "./ExperienceForm.module.css";
import { achievementOptions } from "@/lib/cvAchievements";
import { AchievementEditor } from "./AchievementEditor";
import { SegmentedToggle } from "@/components/admin/SegmentedToggle/SegmentedToggle";
import Link from "next/link";
import type { AboutExperience } from "@/lib/about";
import styles from "@/app/admin/(dashboard)/admin.module.css";

type Props = { action: string; item?: AboutExperience };
const Field = ({ label, name, value, type = "text", required = false }: { label: string; name: string; value?: string; type?: string; required?: boolean }) => (
  <label className={styles.field}><span className="label-small" style={{ color: "var(--text-secondary)" }}>{label}</span><input className={styles.input} type={type} name={name} defaultValue={value ?? ""} required={required} /></label>
);

export function ExperienceForm({ action, item }: Props) {
  return <form className={styles.form} action={action} method="POST">
    <AdminContentTabs header={
      <header className={styles.pageHeader}>
        <h1 className="heading-01">{item ? "Edit experience" : "New experience"}</h1>
        <div className={styles.formActions}>
          <Link href="/admin/about-experiences" className={styles.tertiaryButton}>Cancel</Link>
          <button type="submit" className={styles.submit}><span className="label-button">Save experience</span></button>
        </div>
      </header>
    } tabs={[
      { id: "details", label: "Details", content: <div className={`${styles.form} ${local.details}`}>
        <div className={local.pair}>
          <Field label="Start date" name="start_date" type="date" value={item?.start_date} required />
          <Field label="End date (leave empty for Present)" name="end_date" type="date" value={item?.end_date} />
        </div>
        <Field label="Job title" name="job_title" value={item?.job_title} required />
        <div className={local.pair}>
          <Field label="Company name" name="company_name" value={item?.company_name} required />
          <Field label="Business profile" name="business_profile" value={item?.business_profile} required />
        </div>
        <label className={styles.field}><span className="label-small" style={{ color: "var(--text-secondary)" }}>Description</span><textarea className={styles.textarea} name="description" defaultValue={item?.description ?? ""} required /></label>
        <SegmentedToggle name="published" label="About page" onLabel="Show" offLabel="Hide" defaultChecked={item ? !!item.published : true} />
        <p className="body-small">The company remains available when connecting case study highlights to the CV.</p>
      </div> },
      { id: "achievements", label: "Achievements", content: <AchievementEditor {...achievementOptions(item?.id)} /> },
    ]} />
  </form>;
}
