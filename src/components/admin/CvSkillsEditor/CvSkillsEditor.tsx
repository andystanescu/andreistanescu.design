"use client";

import { useState } from "react";
import Link from "next/link";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { TagSuggestions } from "@/components/admin/TagSuggestions/TagSuggestions";
import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import { EmptyState } from "@/components/EmptyState/EmptyState";
import type { CvPurpose } from "@/lib/cvHighlights";
import type { CvSkillCategory } from "@/lib/cvSkills";
import adminStyles from "@/app/admin/(dashboard)/admin.module.css";
import tagStyles from "@/components/admin/ContentEditorShell/ContentEditorShell.module.css";
import styles from "./CvSkillsEditor.module.css";

export function CvSkillsEditor({ initialCategories, purposes, previewOnly = false }: { initialCategories: CvSkillCategory[]; purposes: CvPurpose[]; previewOnly?: boolean }) {
  const [categories, setCategories] = useState(initialCategories);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [openSkill, setOpenSkill] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const update = (next: CvSkillCategory[]) => { setCategories(next); setStatus("idle"); };
  const addSkills = (categoryId: string) => {
    const values = (drafts[categoryId] || "").split(/[,;\n]+/).map((value) => value.trim()).filter(Boolean);
    if (!values.length) return;
    update(categories.map((category) => {
      if (category.id !== categoryId) return category;
      const names = new Set(category.skills.map((skill) => skill.name.toLowerCase()));
      const added = values.filter((name) => { const key = name.toLowerCase(); if (names.has(key)) return false; names.add(key); return true; }).map((name) => ({ id: crypto.randomUUID(), name, purposeIds: [] }));
      return { ...category, skills: [...category.skills, ...added] };
    }));
    setDrafts((current) => ({ ...current, [categoryId]: "" }));
  };
  const save = async () => {
    if (Object.values(drafts).some((value) => value.trim())) { setError("Add the skills in the input fields before saving."); setStatus("error"); return; }
    if (previewOnly) { setError(""); setStatus("saved"); return; }
    setStatus("saving"); setError("");
    try {
      const response = await fetch("/api/admin/about/skills", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(categories) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save skills.");
      setCategories(result.categories); setStatus("saved");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not save skills."); setStatus("error"); }
  };
  return <div className={styles.editor}>
    <div className={styles.intro}><h2 className="heading-03">Skills</h2><p className="body-small">Group your skills into categories for the CV. This section is visible only in the admin panel.</p><p className="body-small">Select a skill to assign CV purposes. Relevant skills can then be brought forward for the selected purpose. <Link href="/admin/about/cv">Manage CV purposes</Link>.</p></div>
    {error ? <StatusBanner key={error} tone="error" title="Skills could not be saved" focus>{error}</StatusBanner> : status === "saved" ? <StatusBanner tone="success" focus>Skills saved for the CV editor.</StatusBanner> : null}
    {categories.length === 0 && <EmptyState variant="inline" headingLevel="h3" title="No skill categories yet" description="Add a category to start grouping your skills." />}
    {categories.map((category, index) => <section className={styles.category} key={category.id} aria-label={`Skill category ${index + 1}`}>
      <div className={styles.categoryHeader}><label className={styles.categoryName}><span>Category name</span><input className={adminStyles.input} value={category.name} maxLength={100} placeholder="e.g. Design systems" onChange={(event) => update(categories.map((item) => item.id === category.id ? { ...item, name: event.target.value } : item))} /></label><button type="button" className={adminStyles.tertiaryButton} onClick={() => update(categories.filter((item) => item.id !== category.id))}>Remove category</button></div>
      <div className={tagStyles.tagComposer}><input className={adminStyles.input} aria-label={`Add skills to ${category.name || `category ${index + 1}`}`} placeholder="Add one skill or paste several separated by commas" value={drafts[category.id] || ""} onChange={(event) => setDrafts((current) => ({ ...current, [category.id]: event.target.value }))} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addSkills(category.id); } }} /><button type="button" className={tagStyles.addTagButton} onClick={() => addSkills(category.id)}>Add skills</button></div>
      <TagSuggestions draft={drafts[category.id] || ""} existingTags={[...new Set(categories.flatMap((item) => item.skills.map((skill) => skill.name)))]} selectedTags={category.skills.map((skill) => skill.name)} onSelect={(name) => { update(categories.map((item) => item.id === category.id ? { ...item, skills: [...item.skills, { id: crypto.randomUUID(), name, purposeIds: [] }] } : item)); setDrafts((current) => ({ ...current, [category.id]: "" })); }} />
      <div className={tagStyles.tagList} aria-label={`Skills in ${category.name || `category ${index + 1}`}`}>{category.skills.map((skill) => <span className={tagStyles.tag} key={skill.id}><button type="button" className={styles.skillName} aria-expanded={openSkill === skill.id} aria-label={`Edit purposes for ${skill.name}`} onClick={() => setOpenSkill(openSkill === skill.id ? null : skill.id)}>{skill.name}</button><button type="button" aria-label={`Remove ${skill.name}`} onClick={() => { update(categories.map((item) => item.id === category.id ? { ...item, skills: item.skills.filter((entry) => entry.id !== skill.id) } : item)); if (openSkill === skill.id) setOpenSkill(null); }}><AdminIcon name="action-close" /></button></span>)}</div>
      {category.skills.map((skill) => openSkill === skill.id && <fieldset key={skill.id} className={styles.purposes}><legend>Purposes for {skill.name}</legend>{purposes.length ? purposes.map((purpose) => <label key={purpose.id}><input type="checkbox" checked={skill.purposeIds.includes(purpose.id)} onChange={(event) => update(categories.map((item) => item.id === category.id ? { ...item, skills: item.skills.map((entry) => entry.id === skill.id ? { ...entry, purposeIds: event.target.checked ? [...entry.purposeIds, purpose.id] : entry.purposeIds.filter((id) => id !== purpose.id) } : entry) } : item))} />{purpose.name}</label>) : <p className="body-small">Add a purpose in the CV editor to assign it here.</p>}</fieldset>)}
      <small className={tagStyles.tagHint}>Separate multiple skills with commas, semicolons or new lines.</small>
    </section>)}
    <div className={styles.actions}><button type="button" className={adminStyles.secondaryButton} onClick={() => update([...categories, { id: crypto.randomUUID(), name: "", skills: [] }])}>+ Add category</button><button type="button" className={adminStyles.submit} disabled={status === "saving"} onClick={() => void save()}>{status === "saving" ? "Saving…" : "Save skills"}</button></div>
  </div>;
}
