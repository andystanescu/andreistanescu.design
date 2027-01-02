"use client";

import { useState } from "react";
import type { CvSource } from "@/lib/cvDraft";
import { AdminIcon } from "../AdminIcon/AdminIcon";
import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import type { CvPurpose } from "@/lib/cvHighlights";
import adminStyles from "@/app/admin/(dashboard)/admin.module.css";
import styles from "@/components/admin/CaseStudyEditor/CaseStudyEditor.module.css";

export function CvPurposeManager({ initialPurposes, achievements = [], previewOnly = false, onChange }: { initialPurposes: CvPurpose[]; achievements?: CvSource[]; previewOnly?: boolean; onChange?: (purposes: CvPurpose[]) => void }) {
  const [purposes, setPurposes] = useState(initialPurposes);
  const [newPurpose, setNewPurpose] = useState("");
  const [editing, setEditing] = useState<CvPurpose | null>(null);
  const selected = editing?.achievementIds ?? achievements.filter(a => editing && a.purposeIds?.includes(editing.id)).map(a => a.id);
  const lookup = new Map(achievements.map(item => [item.id, item]));
  function move(index: number, offset: number) {
    if (!editing) return;
    const order = [...selected];
    order.splice(index + offset, 0, ...order.splice(index, 1));
    setEditing({ ...editing, achievementIds: order });
  }
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const savePurposes = async (next: CvPurpose[]) => {
    if (previewOnly) { setPurposes(next); setNewPurpose(""); setEditing(null); return; }
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/admin/cv-purposes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save purposes.");
      setPurposes(result.purposes); onChange?.(result.purposes); setNewPurpose(""); setEditing(null);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save purposes."); }
    finally { setSaving(false); }
  };
  return <section className={styles.cvPurposeSection} aria-labelledby="cv-purposes-title">
    <h2 id="cv-purposes-title" className="heading-03">CV purposes</h2>
    <p className="body-small">Edit a purpose to choose and rank highlights. Leave the title and About fields blank to use the standard content.</p>
    {message && <StatusBanner key={message} tone="error" title="CV purposes could not be saved" focus>{message}</StatusBanner>}
    {purposes.map(purpose => editing?.id === purpose.id ? <div className={styles.cvHighlightCard} key={purpose.id}>
      <label className={styles.cvField}>Purpose name<input className={adminStyles.input} value={editing.name} maxLength={100} onChange={e => setEditing({ ...editing, name: e.target.value })} /></label>
      <label className={styles.cvField}>Professional title (optional)<input className={adminStyles.input} maxLength={160} value={editing.professionalTitle ?? ""} onChange={e => setEditing({ ...editing, professionalTitle: e.target.value })} /></label>
      <label className={styles.cvField}>About (optional)<textarea className={adminStyles.textarea} maxLength={5000} value={editing.about ?? ""} onChange={e => setEditing({ ...editing, about: e.target.value })} /></label>
      <h3 className="heading-03">Highlight order</h3>
      <p className="body-small">The draft limit and exclusions still apply. Other achievements stay under their roles.</p>
      {selected.map((id, index) => {
        const item = lookup.get(id);
        return <div className={styles.cvPurposeRow} key={id}>
          <span>{index + 1}. {item ? label(item) : "Unavailable achievement"}</span>
          <button type="button" className={adminStyles.tertiaryButton} disabled={!index} aria-label={`Move highlight ${index + 1} up`} onClick={() => move(index, -1)}><AdminIcon name="direction-arrow-up" /></button>
          <button type="button" className={adminStyles.tertiaryButton} disabled={index === selected.length - 1} aria-label={`Move highlight ${index + 1} down`} onClick={() => move(index, 1)}><AdminIcon name="direction-arrow-down" /></button>
          <button type="button" className={adminStyles.tertiaryButton} onClick={() => setEditing({ ...editing, achievementIds: selected.filter(key => key !== id) })}>Remove</button>
        </div>;
      })}
      <label className={styles.cvField}>Add to Highlights
        <select className={adminStyles.input} value="" onChange={e => setEditing({ ...editing, achievementIds: [...selected, e.target.value] })}>
          <option value="" disabled>Choose an achievement</option>
          {achievements.filter(a => !selected.includes(a.id)).map(a => <option value={a.id} key={a.id}>{label(a)}</option>)}
        </select>
      </label>
      <div className={styles.cvPurposeRow}>
        <button type="button" className={adminStyles.secondaryButton} disabled={saving || !editing.name.trim()} onClick={() => void savePurposes(purposes.map(item => item.id === purpose.id ? editing : item))}>Save purpose</button>
        <button type="button" className={adminStyles.tertiaryButton} disabled={saving} onClick={() => setEditing(null)}>Cancel</button>
      </div>
    </div> : <div key={purpose.id} className={styles.cvPurposeRow}>
      <span>{purpose.name}</span>
      <button type="button" className={adminStyles.tertiaryButton} disabled={saving || !!editing} onClick={() => setEditing(purpose)}>Edit</button>
      <button type="button" className={adminStyles.tertiaryButton} disabled={saving || !!editing} onClick={() => void savePurposes(purposes.filter(item => item.id !== purpose.id))}>Remove</button>
    </div>)}
    {!editing && <div className={styles.cvPurposeRow}><input className={adminStyles.input} aria-label="New purpose name" placeholder="Add a purpose" maxLength={100} value={newPurpose} onChange={(event) => setNewPurpose(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && newPurpose.trim() && !saving) { event.preventDefault(); void savePurposes([...purposes, { id: crypto.randomUUID(), name: newPurpose }]); } }} /><button type="button" className={adminStyles.secondaryButton} disabled={saving || !newPurpose.trim()} onClick={() => void savePurposes([...purposes, { id: crypto.randomUUID(), name: newPurpose }])}>Add purpose</button></div>}
  </section>;
}

function label(item: CvSource) {
  return item.experienceId ? [item.title || item.description, item.context].filter(Boolean).join(" — ")
    : "Needs assignment · " + item.title + " — " + item.description;
}
