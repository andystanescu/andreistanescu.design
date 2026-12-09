import Blockquote from "@tiptap/extension-blockquote";
import Paragraph from "@tiptap/extension-paragraph";
import styles from "../RichTextEditor.module.css";

export const AttributedBlockquote = Blockquote.extend({
  addAttributes() {
    return {
      attribution: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-attribution") || "",
        renderHTML: (attributes: { attribution?: string }) =>
          attributes.attribution ? { "data-attribution": attributes.attribution } : {},
      },
    };
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      let currentNode = node;
      const dom = document.createElement("blockquote");
      const contentDOM = document.createElement("div");
      const input = document.createElement("input");
      input.type = "text";
      input.className = `${styles.imageCaptionInput} ${styles.quoteAttributionInput}`;
      input.placeholder = "Quote attribution";
      input.setAttribute("aria-label", "Quote attribution");
      input.contentEditable = "false";
      input.value = node.attrs.attribution || "";
      const syncVisibility = () => {
        let position: number | undefined;
        try {
          position = typeof getPos === "function" ? getPos() : undefined;
        } catch {
          return;
        }
        if (typeof position !== "number") return;
        const { from, to } = editor.state.selection;
        const selectionIsInsideQuote = from > position && to < position + currentNode.nodeSize;
        const shouldHide = !selectionIsInsideQuote && document.activeElement !== input;
        // Avoid repeatedly writing the same DOM attribute. ProseMirror observes
        // node-view mutations, so redundant writes can create a render loop
        // while an existing case study is being opened.
        if (input.hidden !== shouldHide) input.hidden = shouldHide;
      };
      input.addEventListener("input", () => {
        const position = typeof getPos === "function" ? getPos() : undefined;
        if (typeof position !== "number") return;
        editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined, { ...currentNode.attrs, attribution: input.value }));
      });
      input.addEventListener("mousedown", (event) => event.stopPropagation());
      input.addEventListener("blur", syncVisibility);
      editor.on("selectionUpdate", syncVisibility);
      dom.append(contentDOM, input);
      queueMicrotask(syncVisibility);
      return {
        dom,
        contentDOM,
        stopEvent: (event) => event.target === input,
        ignoreMutation: (mutation) => mutation.target === input,
        update: (updatedNode) => {
          if (updatedNode.type !== currentNode.type) return false;
          currentNode = updatedNode;
          if (document.activeElement !== input) input.value = updatedNode.attrs.attribution || "";
          syncVisibility();
          return true;
        },
        destroy: () => {
          editor.off("selectionUpdate", syncVisibility);
          input.removeEventListener("blur", syncVisibility);
        },
      };
    };
  },
});

export const StyledParagraph = Paragraph.extend({
  addAttributes() {
    return {
      className: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("class") || "",
        renderHTML: (attributes: { className?: string }) =>
          attributes.className ? { class: attributes.className } : {},
      },
    };
  },
});

