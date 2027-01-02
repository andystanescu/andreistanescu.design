"use client";

import styles from "@/app/admin/(dashboard)/admin.module.css";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { enquiryLabels, type EnquiryQuality } from "@/lib/enquiryQuality";

export function EnquiryClassification({ id, initial }: { id: number; initial: EnquiryQuality | null }) {
  const router = useRouter();
  const [value, setValue] = useState(initial ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save(next: string) {
    const previous = value;
    setValue(next);
    setStatus("saving");
    try {
      const response = await fetch(`/api/admin/submissions/${id}`, {
        method: "POST", body: new URLSearchParams({ action: "classify", quality: next }),
      });
      if (!response.ok || (await response.json()).quality !== (next || null)) throw new Error();
      setStatus("saved");
      router.refresh();
    } catch {
      setValue(previous);
      setStatus("error");
    }
  }

  return <div className={styles.field}>
    <label className="label-small" htmlFor={`quality-${id}`}>Enquiry quality</label>
    <select id={`quality-${id}`} className={styles.input} value={value} disabled={status === "saving"}
      aria-label={`Enquiry quality for submission ${id}`} onChange={event => void save(event.target.value)}>
      <option value="">Unreviewed</option>
      {Object.entries(enquiryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
    <span role="status" className="body-small">{status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}</span>
    {status === "error" && <span role="alert" className="body-small" style={{ color: "var(--text-error)" }}>Could not save. Try again.</span>}
  </div>;
}

export function SubmissionActions({ id, category }: { id: number; category: "submitted" | "failed" | "blocked" }) {
  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    const action = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (action?.value === "delete" && !window.confirm("Delete this submission permanently?")) event.preventDefault();
  }
  return <form action={`/api/admin/submissions/${id}`} method="POST" className={styles.submissionActions} onSubmit={confirmDelete}>
    {category === "failed" && <button type="submit" name="action" value="retry" className={styles.tertiaryButton}>Retry</button>}
    {category === "blocked" && <button type="submit" name="action" value="unblock" className={styles.tertiaryButton}>Unblock</button>}
    <button type="submit" name="action" value="delete" className={styles.tertiaryButton}>Delete</button>
  </form>;
}
