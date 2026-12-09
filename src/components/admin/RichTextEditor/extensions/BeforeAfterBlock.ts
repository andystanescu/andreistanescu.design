import { Node as TiptapNode } from "@tiptap/core";
import styles from "../RichTextEditor.module.css";

export const BeforeAfterBlock = TiptapNode.create({
  name: "beforeAfter",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      comparison: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-before-after") || "", renderHTML: (attributes: { comparison?: string }) => ({ "data-before-after": attributes.comparison || "" }) },
      mediaVariant: { default: "wide", parseHTML: (element: HTMLElement) => element.getAttribute("data-media-variant") || "wide", renderHTML: (attributes: { mediaVariant?: string }) => ({ "data-media-variant": attributes.mediaVariant || "wide" }) },
    };
  },
  parseHTML() { return [{ tag: "aside[data-before-after]" }]; },
  renderHTML({ HTMLAttributes }) { return ["aside", HTMLAttributes]; },
  addNodeView() {
    return () => {
      const element = document.createElement("aside");
      element.className = styles.galleryBlock;
      element.contentEditable = "false";
      element.textContent = "Before / after comparison";
      return { dom: element };
    };
  },
});

