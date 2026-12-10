"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import styles from "@/app/admin/(dashboard)/admin.module.css";

export type EditableCategory = { id: number; name: string; description: string };
type CategoryEditorState = { name: string; setName: (value: string) => void; description: string };
const CategoryEditorContext = createContext<CategoryEditorState | null>(null);

export function useCategoryEditor() {
  const value = useContext(CategoryEditorContext);
  if (!value) throw new Error("Category editor controls require CategoryEditor");
  return value;
}

export function CategoryEditor({ category, children }: { category: EditableCategory; children?: ReactNode }) {
  const [name, setName] = useState(category.name);
  const [description, setDescription] = useState(category.description);
  return <CategoryEditorContext.Provider value={{ name, setName, description }}>
    <form className={styles.form} action={`/api/admin/categories/${category.id}`} method="POST" encType="multipart/form-data">
      <label className={styles.field}><span className="label-small">Category title</span><input className={styles.input} name="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} /></label>
      <label className={styles.field}><span className="label-small">General description</span><textarea className={styles.textarea} name="description" value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      {children}
      <div className={styles.formActions}><Link href="/admin/categories" className={styles.tertiaryButton}>Cancel</Link><button className={styles.submit} type="submit">Save changes</button></div>
    </form>
  </CategoryEditorContext.Provider>;
}
