import Image from "@tiptap/extension-image";
import styles from "../RichTextEditor.module.css";

// Images remain ordinary HTML images when the editor is saved, but in the
// editor they get a small native corner handle for manual resizing.
export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("width") || null,
        renderHTML: (attributes: { width?: string | null }) =>
          attributes.width ? { width: attributes.width } : {},
      },
      caption: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-caption") || "",
        renderHTML: (attributes: { caption?: string }) =>
          attributes.caption ? { "data-caption": attributes.caption } : {},
      },
      source: {
        default: "",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-source") || element.closest("figure")?.querySelector("[data-figure-context]")?.textContent || "",
        renderHTML: (attributes: { source?: string }) => attributes.source ? { "data-source": attributes.source } : {},
      },
      mediaVariant: {
        default: "contained",
        parseHTML: (element: HTMLElement) => element.getAttribute("data-media-variant") || element.closest("figure")?.getAttribute("data-media-variant") || "contained",
        renderHTML: (attributes: { mediaVariant?: string }) => ({ "data-media-variant": attributes.mediaVariant || "contained" }),
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "figure",
        getAttrs: (element: HTMLElement) => {
          const image = element.querySelector("img[src]");
          if (!image) return false;
          const figcaption = element.querySelector("figcaption");
          const context = figcaption?.querySelector("[data-figure-context]")?.textContent || "";
          return {
            src: image.getAttribute("src"), alt: image.getAttribute("alt") || "",
            title: image.getAttribute("title") || "", width: image.getAttribute("width") || null,
            caption: figcaption?.querySelector("[data-figure-caption]")?.textContent || (context ? Array.from(figcaption?.childNodes || []).filter((child) => child.nodeType === Node.TEXT_NODE).map((child) => child.textContent).join("").trim() : figcaption?.textContent || ""),
            source: context,
            mediaVariant: element.getAttribute("data-media-variant") || image.getAttribute("data-media-variant") || "contained",
          };
        },
      },
      ...(this.parent?.() || []),
    ];
  },
  renderHTML({ HTMLAttributes, node }: { HTMLAttributes: Record<string, unknown>; node: { attrs: { caption?: string; source?: string; mediaVariant?: string } } }) {
    const caption = typeof node.attrs.caption === "string" ? node.attrs.caption.trim() : "";
    const source = typeof node.attrs.source === "string" ? node.attrs.source.trim() : "";
    if (!caption && !source) return ["img", HTMLAttributes];
    const imageAttributes = { ...HTMLAttributes };
    delete imageAttributes["data-media-variant"];
    delete imageAttributes["data-source"];
    const captionContent: Array<string | Record<string, string> | unknown[]> = ["figcaption", {}];
    if (caption) captionContent.push(["span", { "data-figure-caption": "" }, caption]);
    if (source) captionContent.push(["small", { "data-figure-context": "" }, source]);
    return ["figure", { "data-media-variant": node.attrs.mediaVariant || "contained" }, ["img", imageAttributes], captionContent];
  },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const wrapper = document.createElement("span");
      const image = document.createElement("img");
      const handle = document.createElement("button");
      const captionInput = document.createElement("input");
      const sourceInput = document.createElement("input");
      const attrs = node.attrs as { src: string; alt?: string; title?: string; width?: string | null; caption?: string; source?: string; mediaVariant?: string };

      wrapper.className = styles.resizableImage;
      wrapper.setAttribute("data-resizable-image", "true");
      wrapper.setAttribute("data-media-variant", attrs.mediaVariant || "contained");
      wrapper.setAttribute("contenteditable", "false");
      image.src = attrs.src;
      image.alt = attrs.alt || "";
      image.draggable = true;
      if (attrs.title) image.title = attrs.title;
      if (attrs.width) image.width = Number(attrs.width);
      captionInput.type = "text";
      captionInput.className = styles.imageCaptionInput;
      captionInput.placeholder = "Add image caption…";
      captionInput.setAttribute("aria-label", "Image caption");
      captionInput.value = attrs.caption || "";
      sourceInput.type = "text";
      sourceInput.className = `${styles.imageCaptionInput} ${styles.figureContextInput}`;
      sourceInput.placeholder = "Optional source or context…";
      sourceInput.setAttribute("aria-label", "Image source or context");
      sourceInput.value = attrs.source || "";
      handle.type = "button";
      handle.className = styles.imageResizeHandle;
      handle.setAttribute("aria-label", "Resize image");
      handle.title = "Drag to resize image";
      wrapper.append(image, captionInput, sourceInput, handle);

      const updateWidth = (width: number) => {
        const pos = typeof getPos === "function" ? getPos() : null;
        if (pos == null) return;
        editor.view.dispatch(
          editor.state.tr.setNodeMarkup(pos, undefined, {
            ...node.attrs,
            width: String(Math.round(width)),
          })
        );
      };

      const selectImage = (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        const pos = typeof getPos === "function" ? getPos() : null;
        if (pos != null) editor.commands.setNodeSelection(pos);
      };

      const updateCaption = () => {
        const pos = typeof getPos === "function" ? getPos() : null;
        if (pos == null) return;
        const currentNode = editor.state.doc.nodeAt(pos);
        if (!currentNode) return;
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...currentNode.attrs, caption: captionInput.value }));
      };

      const updateSource = () => {
        const pos = typeof getPos === "function" ? getPos() : null;
        if (pos == null) return;
        const currentNode = editor.state.doc.nodeAt(pos);
        if (!currentNode) return;
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...currentNode.attrs, source: sourceInput.value }));
      };

      const startResize = (event: PointerEvent) => {
        event.preventDefault();
        event.stopPropagation();
        const startX = event.clientX;
        const startWidth = image.getBoundingClientRect().width;
        const maxWidth = editor.view.dom.clientWidth || startWidth;
        handle.setPointerCapture?.(event.pointerId);

        const move = (moveEvent: PointerEvent) => {
          const nextWidth = Math.max(120, Math.min(maxWidth, startWidth + moveEvent.clientX - startX));
          wrapper.style.width = `${nextWidth}px`;
        };
        const finish = () => {
          const width = image.getBoundingClientRect().width;
          updateWidth(width);
          wrapper.style.width = "";
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", finish);
          window.removeEventListener("pointercancel", finish);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", finish, { once: true });
        window.addEventListener("pointercancel", finish, { once: true });
      };

      handle.addEventListener("pointerdown", startResize);
      image.addEventListener("click", selectImage);
      captionInput.addEventListener("input", updateCaption);
      sourceInput.addEventListener("input", updateSource);
      return {
        dom: wrapper,
        stopEvent: (event: Event) => event.target === handle || handle.contains(event.target as Node) || event.target === captionInput || event.target === sourceInput,
        update: (updatedNode: typeof node) => {
          if (updatedNode.type !== node.type) return false;
          image.src = updatedNode.attrs.src;
          image.alt = updatedNode.attrs.alt || "";
          if (updatedNode.attrs.width) image.width = Number(updatedNode.attrs.width);
          else image.removeAttribute("width");
          captionInput.value = updatedNode.attrs.caption || "";
          sourceInput.value = updatedNode.attrs.source || "";
          wrapper.setAttribute("data-media-variant", updatedNode.attrs.mediaVariant || "contained");
          return true;
        },
        destroy: () => {
          handle.removeEventListener("pointerdown", startResize);
          image.removeEventListener("click", selectImage);
          captionInput.removeEventListener("input", updateCaption);
          sourceInput.removeEventListener("input", updateSource);
        },
      };
    };
  },
});

