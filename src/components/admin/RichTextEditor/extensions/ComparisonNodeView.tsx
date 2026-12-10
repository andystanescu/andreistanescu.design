"use client";

import { useContext, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { BeforeAfterComparison } from "@/components/BeforeAfterComparison/BeforeAfterComparison";
import { EditorBlockContext } from "../EditorBlockContext";
import styles from "../RichTextEditor.module.css";

type Image = { src: string; alt?: string };
function readComparison(value: unknown): { before: Image; after: Image } {
  try { const data = JSON.parse(decodeURIComponent(typeof value === "string" ? value : "")); return { before: { src: typeof data?.before?.src === "string" ? data.before.src : "", alt: data?.before?.alt || "Before" }, after: { src: typeof data?.after?.src === "string" ? data.after.src : "", alt: data?.after?.alt || "After" } }; } catch { return { before: { src: "", alt: "Before" }, after: { src: "", alt: "After" } }; }
}

export function ComparisonNodeView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const { uploadImage } = useContext(EditorBlockContext);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const comparison = readComparison(node.attrs.comparison);
  async function change(kind: "before" | "after", file?: File) {
    if (!file) return;
    setUploading(true); setError("");
    try { const src = await uploadImage(file); if (src) updateAttributes({ comparison: encodeURIComponent(JSON.stringify({ ...comparison, [kind]: { ...comparison[kind], src } })) }); else setError("The image could not be uploaded. Try again."); }
    catch { setError("The image could not be uploaded. Try again."); }
    finally { setUploading(false); }
  }
  const complete = Boolean(comparison.before.src && comparison.after.src);
  return <NodeViewWrapper className={styles.editorBlockFrame} contentEditable={false} data-comparison-editor="true">
    {complete ? <BeforeAfterComparison before={comparison.before} after={comparison.after} /> : <p className={styles.editorBlockEmpty}>Add a before and an after image to preview the comparison.</p>}
    <details className={styles.liveCodeSettings} open={!complete || undefined}>
      <summary>Edit comparison</summary>
      <div className={styles.editorBlockSettings}>
        <label className={styles.runtimeControl}><span>Media width</span><select aria-label="Comparison media width" value={node.attrs.mediaVariant || "wide"} onChange={(event) => updateAttributes({ mediaVariant: event.target.value })}><option value="contained">Contained</option><option value="wide">Wide</option><option value="bleed">Full bleed</option></select></label>
        <div className={styles.comparisonSlots}>{(["before", "after"] as const).map((kind) => <label className={styles.comparisonSlot} key={kind}>
          <span className={styles.comparisonSlotLabel}>{kind === "before" ? "Before image" : "After image"}</span>
          <span className={styles.comparisonUpload}>{comparison[kind].src ?
            // Uploaded image URLs can also be local preview URLs.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={comparison[kind].src} alt="" /> : "Choose image"}</span>
          <input type="file" accept="image/*" disabled={uploading} aria-label={`${kind === "before" ? "Before" : "After"} image`} onChange={(event) => { void change(kind, event.target.files?.[0]); event.target.value = ""; }} />
          <span className={styles.comparisonSlotAction}>{comparison[kind].src ? "Replace image" : "Upload image"}</span>
        </label>)}</div>
        {error && <p role="alert">{error}</p>}
        <button type="button" onClick={deleteNode}>Remove comparison</button>
      </div>
    </details>
  </NodeViewWrapper>;
}
