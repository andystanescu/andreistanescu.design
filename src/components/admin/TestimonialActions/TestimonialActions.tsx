"use client";
import { SegmentedToggle } from "@/components/admin/SegmentedToggle/SegmentedToggle";
import type { FormEvent } from "react";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import styles from "@/app/admin/(dashboard)/admin.module.css";

export function TestimonialActions({ id, name, published }: { id: number; name: string; published: boolean }) {
  function confirmDelete(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(`Permanently delete the testimonial from “${name}”?`)) event.preventDefault();
  }
  return <>
    <form className={styles.publicationForm} action="/api/admin/testimonials" method="post"><input type="hidden" name="id" value={id} /><input type="hidden" name="action" value="toggle" /><SegmentedToggle name="published" label={`Publication status for testimonial from ${name}`} hideLabel onLabel="Published" offLabel="Draft" defaultChecked={published} autoSubmit /><noscript><button type="submit">Update status</button></noscript></form>
    <form action="/api/admin/testimonials" method="post" onSubmit={confirmDelete} className={styles.deleteForm}><input type="hidden" name="id" value={id} /><button className={styles.deleteButton} name="action" value="delete" aria-label={`Delete testimonial from ${name}`} title="Delete testimonial"><AdminIcon name="action-delete" /></button></form>
  </>;
}
