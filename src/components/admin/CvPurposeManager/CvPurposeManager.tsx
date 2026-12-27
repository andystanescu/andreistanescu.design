"use client";

import { useState } from "react";
import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import type { CvPurpose } from "@/lib/cvHighlights";
import adminStyles from "@/app/admin/(dashboard)/admin.module.css";
import styles from "@/components/admin/CaseStudyEditor/CaseStudyEditor.module.css";

export function CvPurposeManager({ initialPurposes, previewOnly = false, onChange }: { initialPurposes: CvPurpose[]; previewOnly?: boolean; onChange?: (purposes: CvPurpose[]) => void }) {
  const [purposes, setPurposes] = useState(initialPurposes);
  const [newPurpose, setNewPurpose] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const savePurposes = async (next: CvPurpose[]) => {
    if (previewOnly) { setPurposes(next); setNewPurpose(""); setEditingId(null); return; }
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/admin/cv-purposes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save purposes.");
      setPurposes(result.purposes); onChange?.(result.purposes); setNewPurpose(""); setEditingId(null);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save purposes."); }
    finally { setSaving(false); }
  };
  return <section className={styles.cvPurposeSection} aria-labelledby="cv-purposes-title">
    <h2 id="cv-purposes-title" className="heading-03">CV purposes</h2>
    <p className="body-small">Purposes prioritise About paragraphs and select matching highlights. All other sections stay the same.</p>
    {message && <StatusBanner key={message} tone="error" title="CV purposes could not be saved" focus>{message}</StatusBanner>}
    {purposes.map((purpose) => <div className={styles.cvPurposeRow} key={purpose.id}>
      {editingId === purpose.id ? <><input className={adminStyles.input} aria-label="Purpose name" value={editingName} maxLength={100} onChange={(event) => setEditingName(event.target.value)} /><button type="button" className={adminStyles.secondaryButton} disabled={saving || !editingName.trim()} onClick={() => void savePurposes(purposes.map((item) => item.id === purpose.id ? { ...item, name: editingName } : item))}>Save name</button><button type="button" className={adminStyles.tertiaryButton} onClick={() => setEditingId(null)}>Cancel</button></> : <><span>{purpose.name}</span><button type="button" className={adminStyles.tertiaryButton} onClick={() => { setEditingId(purpose.id); setEditingName(purpose.name); }}>Edit</button><button type="button" className={adminStyles.tertiaryButton} disabled={saving} onClick={() => void savePurposes(purposes.filter((item) => item.id !== purpose.id))}>Remove</button></>}
    </div>)}
    <div className={styles.cvPurposeRow}><input className={adminStyles.input} aria-label="New purpose name" placeholder="Add a purpose" maxLength={100} value={newPurpose} onChange={(event) => setNewPurpose(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && newPurpose.trim() && !saving) { event.preventDefault(); void savePurposes([...purposes, { id: crypto.randomUUID(), name: newPurpose }]); } }} /><button type="button" className={adminStyles.secondaryButton} disabled={saving || !newPurpose.trim()} onClick={() => void savePurposes([...purposes, { id: crypto.randomUUID(), name: newPurpose }])}>Add purpose</button></div>
  </section>;
}
