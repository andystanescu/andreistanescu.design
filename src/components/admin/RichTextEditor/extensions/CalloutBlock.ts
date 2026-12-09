import { Node as TiptapNode } from "@tiptap/core";

export const CalloutBlock = TiptapNode.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes() {
    return {
      variant: { default: "note", parseHTML: (element: HTMLElement) => element.getAttribute("data-callout") || "note", renderHTML: (attributes: { variant?: string }) => ({ "data-callout": attributes.variant || "note" }) },
      title: { default: "Note", parseHTML: (element: HTMLElement) => element.getAttribute("data-callout-title") || "Note", renderHTML: (attributes: { title?: string }) => ({ "data-callout-title": attributes.title || "Note", "aria-label": attributes.title || "Note" }) },
    };
  },
  parseHTML() { return [{ tag: "aside[data-callout]" }]; },
  renderHTML({ HTMLAttributes }) { return ["aside", HTMLAttributes, 0]; },
});

