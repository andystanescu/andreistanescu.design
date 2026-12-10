import { Node as TiptapNode } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { RelatedReadingOption } from "@/lib/relatedReadings";
import { RelatedInsightNodeView } from "./RelatedInsightNodeView";

export const RelatedInsightBlock = TiptapNode.create<{ readings: RelatedReadingOption[] }>({
  name: "relatedInsight",
  group: "block",
  atom: true,
  addOptions() { return { readings: [] }; },
  addAttributes() {
    return {
      slug: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-related-insight") || "", renderHTML: (attributes: { slug?: string }) => ({ "data-related-insight": attributes.slug || "" }) },
      title: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-title") || "", renderHTML: (attributes: { title?: string }) => attributes.title ? { "data-title": attributes.title } : {} },
      contentType: { default: "article", parseHTML: (element: HTMLElement) => element.getAttribute("data-content-type") === "case_study" ? "case_study" : "article", renderHTML: (attributes: { contentType?: string }) => ({ "data-content-type": attributes.contentType === "case_study" ? "case_study" : "article" }) },
    };
  },
  parseHTML() { return [{ tag: "aside[data-related-insight]" }]; },
  renderHTML({ HTMLAttributes }) { return ["aside", HTMLAttributes]; },
  addNodeView() { return ReactNodeViewRenderer(RelatedInsightNodeView); },
});

