import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { LiveCodeNodeView } from "./LiveCodeNodeView";

// A code block can be flagged "interactive" — on the public page it renders
// as a live, running React component (via react-live) instead of
// syntax-highlighted text. The flag round-trips as data-interactive="true"
// on the <pre> (see RichContent's splitInteractiveBlocks, which looks for
// exactly that attribute).
export const InteractiveCodeBlock = CodeBlockLowlight.extend({
  addNodeView() { return ReactNodeViewRenderer(LiveCodeNodeView); },
  addAttributes() {
    return {
      ...this.parent?.(),
      interactive: {
        default: true,
        parseHTML: () => true,
        renderHTML: () => ({ "data-interactive": "true" }),
      },
      chrome: {
        default: "framed",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-chrome") || "framed",
        renderHTML: (attributes: { chrome?: string }) =>
          attributes.chrome === "minimal" ? { "data-chrome": "minimal" } : {},
      },
      runtime: {
        default: "auto",
        parseHTML: (element: HTMLElement) => {
          const runtime = element.getAttribute("data-runtime");
          return runtime === "react" || runtime === "html" || runtime === "static" ? runtime : "auto";
        },
        renderHTML: (attributes: { runtime?: string }) => ({ "data-runtime": attributes.runtime || "auto" }),
      },
      mediaVariant: {
        default: "wide",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-media-variant") || "wide",
        renderHTML: (attributes: { mediaVariant?: string }) => ({ "data-media-variant": attributes.mediaVariant || "wide" }),
      },
      embedLabel: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-embed-label") || "",
        renderHTML: (attributes: { embedLabel?: string }) => attributes.embedLabel ? { "data-embed-label": attributes.embedLabel } : {},
      },
      embedHelp: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-embed-help") || "",
        renderHTML: (attributes: { embedHelp?: string }) => attributes.embedHelp ? { "data-embed-help": attributes.embedHelp } : {},
      },
    };
  },
});

