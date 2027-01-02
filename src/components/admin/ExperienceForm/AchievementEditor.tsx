"use client";

import { useState } from "react";
import type { Achievement } from "@/lib/cvHighlights";
import styles from "@/app/admin/(dashboard)/admin.module.css";
import cards from "../CaseStudyEditor/CaseStudyEditor.module.css";

type Props = { initial: Achievement[]; pending: Achievement[]; studies: { id: number; title: string }[] };

export function AchievementEditor({ initial, pending, studies }: Props) {
  const [items, setItems] = useState(initial);
  const unassigned = pending.filter(option => !items.some(item => item.id === option.id));
  return <section className={cards.cvHighlightsSection}>
    <h2 className="heading-03">CV achievements</h2>
    <p className="body-small">Write each achievement once. Choose and rank it in CV purposes. A supporting case study is optional and stays private.</p>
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
      return <div key={item.id} className={cards.cvHighlightCard}>
        <div className={cards.cvHighlightHeader}><strong>Achievement {index + 1}</strong>
          <button type="button" className={styles.tertiaryButton} onClick={() => setItems(items.filter(row => row.id !== item.id))}>{item.id.startsWith("study:") ? "Unassign" : "Remove"}</button>
        </div>
        <label className={styles.field}>Title<input className={styles.input} required pattern=".*\S.*" maxLength={160} value={item.title} onChange={e => change({ title: e.target.value })} /></label>
        <label className={styles.field}>Description<textarea className={styles.textarea} required maxLength={5000} value={item.description} onChange={e => {
          e.target.setCustomValidity(e.target.value.trim() ? "" : "Enter a description.");
          change({ description: e.target.value });
        }} /></label>
        <label className={styles.field}>Supporting case study
          <select className={styles.input} value={item.caseStudyId ?? ""} onChange={e => change({ caseStudyId: Number(e.target.value) || undefined })}>
            <option value="">None</option>
            {item.caseStudyId && !studies.some(s => s.id === item.caseStudyId) && <option value={item.caseStudyId}>Unavailable</option>}
            {studies.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
      </div>;
    })}
    <button type="button" className={styles.secondaryButton} disabled={items.length >= 200}
      onClick={() => setItems([...items, { id: crypto.randomUUID(), title: "", description: "" }])}>Add achievement</button>
  </section>;
}
