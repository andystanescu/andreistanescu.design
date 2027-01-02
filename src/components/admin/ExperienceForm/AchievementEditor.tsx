"use client";

import { ExpandableEntry } from "../ExpandableEntry";
import { AdminIcon } from "../AdminIcon/AdminIcon";
import { useState } from "react";
import type { Achievement } from "@/lib/cvHighlights";
import styles from "@/app/admin/(dashboard)/admin.module.css";
import cards from "../CaseStudyEditor/CaseStudyEditor.module.css";

type Props = { initial: Achievement[]; pending: Achievement[]; studies: { id: number; title: string }[] };

export function AchievementEditor({ initial, pending, studies }: Props) {
  const [items, setItems] = useState(initial);
  const unassigned = pending.filter(option => !items.some(item => item.id === option.id));
  return <section className={cards.cvHighlightsSection}>
    <p className="body-small">Describe what you achieved in this role. You can link each achievement to a supporting case study.</p>
    <input type="hidden" name="achievements" value={JSON.stringify(items)} />
    {unassigned.length > 0 && <details>
      <summary>Needs manual assignment ({unassigned.length})</summary>
      {unassigned.map(option => <div key={option.id} className={cards.cvHighlightCard}>
        <strong>{studies.find(s => s.id === option.caseStudyId)?.title}</strong>
        <p>{option.description}</p>
        <button type="button" className={styles.secondaryButton} disabled={items.length >= 200} onClick={() => setItems([...items, option])}>Assign to this role</button>
      </div>)}
    </details>}
    {items.map((item, index) => {
      function change(patch: Partial<Achievement>) {
        setItems(items.map(row => row.id === item.id ? { ...row, ...patch } : row));
      }
      const study = studies.find(s => s.id === item.caseStudyId);
      return <div key={item.id} className={styles.listItem}>
        <ExpandableEntry
          label={`achievement ${index + 1}`}
          heading={study?.title || `Achievement ${index + 1}`}
          excerpt={item.description || "Add a description"}
          initiallyOpen={!initial.some(saved => saved.id === item.id)}
          keepMounted
          actions={<button type="button" className={styles.deleteButton}
            aria-label={`${item.id.startsWith("study:") ? "Unassign" : "Remove"} achievement ${index + 1}`}
            onClick={() => setItems(items.filter(row => row.id !== item.id))}><AdminIcon name="action-delete" /></button>}>
          {() => <div className={styles.form}>
            <label className={styles.field}>Description<textarea className={`${styles.textarea} ${styles.fieldWide}`} required maxLength={5000} value={item.description} onChange={e => {
              e.target.setCustomValidity(e.target.value.trim() ? "" : "Enter a description.");
              change({ description: e.target.value });
            }} /></label>
            <label className={styles.field}>Supporting case study
              <select className={`${styles.input} ${styles.fieldWide}`} value={item.caseStudyId ?? ""} onChange={e => change({ caseStudyId: Number(e.target.value) || undefined })}>
                <option value="">None</option>
                {item.caseStudyId && !studies.some(s => s.id === item.caseStudyId) && <option value={item.caseStudyId}>Unavailable</option>}
                {studies.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </label>
          </div>}
        </ExpandableEntry>
      </div>;
    })}
    <button type="button" className={styles.secondaryButton} disabled={items.length >= 200}
      onClick={() => setItems([...items, { id: crypto.randomUUID(), description: "" }])}>Add achievement</button>
  </section>;
}
