import { Node as TiptapNode } from "@tiptap/core";
import styles from "../RichTextEditor.module.css";

export const RelatedInsightBlock = TiptapNode.create({
  name: "relatedInsight",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      slug: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-related-insight") || "", renderHTML: (attributes: { slug?: string }) => ({ "data-related-insight": attributes.slug || "" }) },
      title: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-title") || "", renderHTML: (attributes: { title?: string }) => attributes.title ? { "data-title": attributes.title } : {} },
      contentType: { default: "article", parseHTML: (element: HTMLElement) => element.getAttribute("data-content-type") === "case_study" ? "case_study" : "article", renderHTML: (attributes: { contentType?: string }) => ({ "data-content-type": attributes.contentType === "case_study" ? "case_study" : "article" }) },
    };
  },
  parseHTML() { return [{ tag: "aside[data-related-insight]" }]; },
  renderHTML({ HTMLAttributes }) { return ["aside", HTMLAttributes]; },
  addNodeView() {
    return ({ node }) => {
      const element = document.createElement("aside");
      element.className = styles.relatedInsightBlock;
      element.contentEditable = "false";
      element.textContent = `Related ${node.attrs.contentType === "case_study" ? "case study" : "article"} · ${node.attrs.title || node.attrs.slug}`;
      return { dom: element };
    };
  },
});

