import { SegmentedToggle } from "@/components/admin/SegmentedToggle/SegmentedToggle";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { ApproachStep } from "@/lib/approachSteps";
import { ImageField } from "@/components/admin/ImageField/ImageField";
import styles from "../../admin.module.css";

export const dynamic = "force-dynamic";

export default async function EditApproachStepPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const step = db
    .prepare("SELECT * FROM approach_steps WHERE id = ?")
    .get(id) as ApproachStep | undefined;

  if (!step) {
    notFound();
  }

  return (
    <>
      <h1 className="heading-01">Edit step</h1>
      {error && <p style={{ color: "var(--border-error)" }}>{error}</p>}
      <form
        className={styles.form}
        action={`/api/admin/approach-steps/${step.id}`}
        method="POST"
        encType="multipart/form-data"
      >
        <label className={styles.field}>
          <span className="label-small" style={{ color: "var(--text-secondary)" }}>
            Title
          </span>
          <input
            type="text"
            name="title"
            defaultValue={step.title}
            required
            className={styles.input}
          />
        </label>

        <label className={styles.field}>
          <span className="label-small" style={{ color: "var(--text-secondary)" }}>
            Description
          </span>
          <textarea
            name="description"
            defaultValue={step.description}
            required
            className={styles.textarea}
          />
        </label>

        <label className={styles.field}>
          <span className="label-small" style={{ color: "var(--text-secondary)" }}>
            Icon
          </span>
          <ImageField name="icon" currentUrl={step.icon} />
        </label>

        <SegmentedToggle name="show_on_homepage" label="on homepage" onLabel="Show" offLabel="Hide" defaultChecked={!!step.show_on_homepage} />

        <SegmentedToggle name="published" label="Publication status" onLabel="Published" offLabel="Draft" defaultChecked={!!step.published} />

        <div className={styles.formActions}>
          <Link href="/admin/approach-steps" className={styles.tertiaryButton}>Cancel</Link>
          <button type="submit" className={styles.submit}>
            <span className="label-button">Save changes</span>
          </button>
        </div>
      </form>
    </>
  );
}
