import { Node as TiptapNode } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { GalleryNodeView } from "./GalleryNodeView";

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
  addNodeView() { return ReactNodeViewRenderer(GalleryNodeView); },
});

