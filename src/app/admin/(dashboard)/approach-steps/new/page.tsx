import { SegmentedToggle } from "@/components/admin/SegmentedToggle/SegmentedToggle";
import Link from "next/link";
import { ImageField } from "@/components/admin/ImageField/ImageField";
import styles from "../../admin.module.css";

export default async function NewApproachStepPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <>
      <h1 className="heading-01">New step</h1>
      {error && <p style={{ color: "var(--border-error)" }}>{error}</p>}
      <form
        className={styles.form}
        action="/api/admin/approach-steps"
        method="POST"
        encType="multipart/form-data"
      >
        <label className={styles.field}>
          <span className="label-small" style={{ color: "var(--text-secondary)" }}>
            Title
          </span>
          <input type="text" name="title" required className={styles.input} />
        </label>

        <label className={styles.field}>
          <span className="label-small" style={{ color: "var(--text-secondary)" }}>
            Description
          </span>
          <textarea name="description" required className={styles.textarea} />
        </label>

        <label className={styles.field}>
          <span className="label-small" style={{ color: "var(--text-secondary)" }}>
            Icon
          </span>
          <ImageField name="icon" />
        </label>

        <SegmentedToggle name="show_on_homepage" label="on homepage" onLabel="Show" offLabel="Hide" defaultChecked />

        <SegmentedToggle name="published" label="Publication status" onLabel="Published" offLabel="Draft" defaultChecked />

        <div className={styles.formActions}>
          <Link href="/admin/approach-steps" className={styles.tertiaryButton}>Cancel</Link>
          <button type="submit" className={styles.submit}>
            <span className="label-button">Create step</span>
          </button>
        </div>
      </form>
    </>
  );
}
