import { Node as TiptapNode } from "@tiptap/core";
import styles from "../RichTextEditor.module.css";

export const GalleryBlock = TiptapNode.create({
  name: "imageGallery",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      images: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-image-gallery") || "", renderHTML: (attributes: { images?: string }) => ({ "data-image-gallery": attributes.images || "" }) },
      mediaVariant: { default: "wide", parseHTML: (element: HTMLElement) => element.getAttribute("data-media-variant") || "wide", renderHTML: (attributes: { mediaVariant?: string }) => ({ "data-media-variant": attributes.mediaVariant || "wide" }) },
    };
  },
  parseHTML() { return [{ tag: "aside[data-image-gallery]" }]; },
  renderHTML({ HTMLAttributes }) { return ["aside", HTMLAttributes]; },
  addNodeView() {
    return ({ node }) => {
      const element = document.createElement("aside");
      element.className = styles.galleryBlock;
      element.contentEditable = "false";
      let count = 0;
      try { count = JSON.parse(decodeURIComponent(node.attrs.images || "")).length; } catch { /* Show malformed data as an empty gallery. */ }
      element.textContent = `Image gallery · ${count} image${count === 1 ? "" : "s"}`;
      return { dom: element };
    };
  },
});

