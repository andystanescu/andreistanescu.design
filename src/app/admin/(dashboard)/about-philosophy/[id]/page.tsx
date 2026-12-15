import { SegmentedToggle } from "@/components/admin/SegmentedToggle/SegmentedToggle";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { AboutItem } from "@/lib/about";
import { ImageField } from "@/components/admin/ImageField/ImageField";
import styles from "../../admin.module.css";

export const dynamic = "force-dynamic";

export default async function EditPhilosophyItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const item = db
    .prepare("SELECT * FROM about_philosophy_items WHERE id = ?")
    .get(id) as AboutItem | undefined;

  if (!item) {
    notFound();
  }

  return (
    <>
      <h1 className="heading-01">Edit philosophy item</h1>
      {error && <p style={{ color: "var(--border-error)" }}>{error}</p>}
      <form
        className={styles.form}
        action={`/api/admin/about-philosophy/${item.id}`}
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
            defaultValue={item.title}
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
            defaultValue={item.description}
            required
            className={styles.textarea}
          />
        </label>

        <label className={styles.field}>
          <span className="label-small" style={{ color: "var(--text-secondary)" }}>
            Icon
          </span>
          <ImageField name="icon" currentUrl={item.icon} />
        </label>

        <SegmentedToggle name="published" label="Publication status" onLabel="Published" offLabel="Draft" defaultChecked={!!item.published} />

        <div className={styles.formActions}>
          <Link href="/admin/about-philosophy" className={styles.tertiaryButton}>Cancel</Link>
          <button type="submit" className={styles.submit}>
            <span className="label-button">Save changes</span>
          </button>
        </div>
      </form>
    </>
  );
}
