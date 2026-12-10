"use client";

import { useContext, useRef, useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { ImageGallery, type GalleryImage } from "@/components/ImageGallery/ImageGallery";
import { EditorBlockContext } from "../EditorBlockContext";
import styles from "../RichTextEditor.module.css";

function readImages(value: unknown): GalleryImage[] {
  try { const items = JSON.parse(decodeURIComponent(typeof value === "string" ? value : "")); return Array.isArray(items) ? items.filter((item): item is GalleryImage => item && typeof item.src === "string") : []; } catch { return []; }
}

export function GalleryNodeView({ node, updateAttributes, deleteNode }: NodeViewProps) {
  const { uploadImage } = useContext(EditorBlockContext);
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const images = readImages(node.attrs.images);
  const save = (items: GalleryImage[]) => updateAttributes({ images: encodeURIComponent(JSON.stringify(items)) });
  async function add(file?: File) {
    if (!file) return;
    setUploading(true); setError("");
    try { const src = await uploadImage(file); if (src) save([...images, { src }]); else setError("The image could not be uploaded. Try again."); }
    catch { setError("The image could not be uploaded. Try again."); }
    finally { setUploading(false); }
  }
  return <NodeViewWrapper className={styles.editorBlockFrame} contentEditable={false} data-gallery-editor="true">
    {images.length ? <ImageGallery key={images.map((image) => image.src).join("|")} images={images} /> : <p className={styles.editorBlockEmpty}>Add images to preview the gallery.</p>}
    <details className={styles.liveCodeSettings} open={!images.length || undefined}>
      <summary>Edit gallery</summary>
      <div className={styles.editorBlockSettings}>
        <label className={styles.runtimeControl}><span>Media width</span><select aria-label="Gallery media width" value={node.attrs.mediaVariant || "wide"} onChange={(event) => updateAttributes({ mediaVariant: event.target.value })}><option value="contained">Contained</option><option value="wide">Wide</option><option value="bleed">Full bleed</option></select></label>
        <div className={styles.galleryComposerList}>{images.map((image, index) => <div className={styles.galleryComposerItem} key={`${image.src}:${index}`}>
          {/* Uploaded image URLs can also be local preview URLs. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.src} alt="" />
          <div><input aria-label={`Alternative text for image ${index + 1}`} placeholder="Alternative text" value={image.alt || ""} onChange={(event) => save(images.map((item, i) => i === index ? { ...item, alt: event.target.value } : item))} /><input aria-label={`Caption for image ${index + 1}`} placeholder="Optional caption" value={image.caption || ""} onChange={(event) => save(images.map((item, i) => i === index ? { ...item, caption: event.target.value } : item))} /></div>
          <button type="button" aria-label={`Remove image ${index + 1}`} onClick={() => save(images.filter((_, i) => i !== index))}>×</button>
        </div>)}</div>
        <button type="button" className={styles.galleryAddButton} disabled={uploading} onClick={() => input.current?.click()}>{uploading ? "Uploading…" : "+ Add image"}</button><input ref={input} type="file" accept="image/*" hidden onChange={(event) => { void add(event.target.files?.[0]); event.target.value = ""; }} />
        {error && <p role="alert">{error}</p>}
        <button type="button" onClick={deleteNode}>Remove gallery</button>
      </div>
    </details>
  </NodeViewWrapper>;
}
