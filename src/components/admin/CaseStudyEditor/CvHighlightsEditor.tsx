"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import type { CvHighlight, CvPurpose } from "@/lib/cvHighlights";
import adminStyles from "@/app/admin/(dashboard)/admin.module.css";
import styles from "./CaseStudyEditor.module.css";

export function CvHighlightsEditor({ assigned = {}, initialPurposes, highlights, onChange }: { assigned?: Record<string, string>; initialPurposes: CvPurpose[]; highlights: CvHighlight[]; onChange: (next: CvHighlight[]) => void }) {
  const [purposes, setPurposes] = useState(initialPurposes);
  useEffect(() => {
    const refresh = () => { void fetch("/api/admin/cv-purposes", { cache: "no-store" }).then((response) => response.ok ? response.json() : null).then((result) => { if (Array.isArray(result?.purposes)) setPurposes(result.purposes); }).catch(() => undefined); };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  const update = (id: string, changes: Partial<CvHighlight>) => onChange(highlights.map((item) => item.id === id ? { ...item, ...changes } : item));
  return <>
    <div className={styles.sectionIntro}><span className="label-eyebrow">CV highlights</span><p className="body-default">For role-based achievements, use <Link href="/admin/about-experiences">Experience</Link>. Assign existing highlights there to keep their references.</p></div>
    <p className="body-small">Save the case study to keep changes to highlights. Purpose-specific rankings in the CV editor take precedence over these tags.</p>
    <p className="body-small">Purposes are shared across all case studies. <Link href="/admin/about/cv" target="_blank" rel="noopener noreferrer">Manage purposes in the CV editor</Link>.</p>
    <section className={styles.cvHighlightsSection} aria-labelledby="cv-highlights-title">
      <h2 id="cv-highlights-title" className="heading-03">Highlights</h2>
      {highlights.length === 0 && <EmptyState variant="inline" headingLevel="h3" title="No highlights yet" description="Add an achievement to get started." />}
      {highlights.map((highlight, index) => Object.hasOwn(assigned, highlight.id) ? <article className={styles.cvHighlightCard} key={highlight.id}>
        <strong>Highlight {index + 1} · Assigned</strong>
        <Link href={`/admin/about-experiences/${assigned[highlight.id]}`}>Edit achievement in Experience</Link>
        {highlight.purposeIds.length > 0 && <button type="button" className={adminStyles.tertiaryButton} onClick={() => update(highlight.id, { purposeIds: [] })}>Clear legacy purpose tags</button>}
      </article> : <article className={styles.cvHighlightCard} key={highlight.id}>
        <div className={styles.cvHighlightHeader}><strong>Highlight {index + 1}</strong><button type="button" className={styles.cvRemove} aria-label={`Remove highlight ${index + 1}`} onClick={() => onChange(highlights.filter((item) => item.id !== highlight.id))}><AdminIcon name="action-delete" /></button></div>
        <label className={styles.cvField}><span>Achievement</span><textarea className={adminStyles.textarea} rows={4} maxLength={5000} value={highlight.text} onChange={(event) => update(highlight.id, { text: event.target.value })} placeholder="Describe the achievement and its impact" /></label>
        <fieldset className={styles.cvPurposeChoices}><legend>Purposes</legend>{purposes.length ? purposes.map((purpose) => <label key={purpose.id}><input type="checkbox" checked={highlight.purposeIds.includes(purpose.id)} onChange={(event) => update(highlight.id, { purposeIds: event.target.checked ? [...highlight.purposeIds, purpose.id] : highlight.purposeIds.filter((id) => id !== purpose.id) })} />{purpose.name}</label>) : <span>Add purposes in the CV editor to assign them to this highlight.</span>}</fieldset>
      </article>)}
      <button type="button" className={styles.addEngagementButton} onClick={() => onChange([...highlights, { id: crypto.randomUUID(), text: "", purposeIds: [] }])}>+ Add highlight</button>
    </section>
  </>;
}
