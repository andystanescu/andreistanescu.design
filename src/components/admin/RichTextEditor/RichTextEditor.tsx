"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useEditor, useEditorState, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { AllSelection, NodeSelection, TextSelection } from "@tiptap/pm/state";
import { createLowlight, common } from "lowlight";
import { AccentMark } from "./AccentMark";
import { AssessmentBlock } from "./extensions/AssessmentBlock";
import { InteractiveCodeBlock } from "./extensions/InteractiveCodeBlock";
import { AttributedBlockquote, StyledParagraph } from "./extensions/TextBlocks";
import { CalloutBlock } from "./extensions/CalloutBlock";
import { RelatedInsightBlock } from "./extensions/RelatedInsightBlock";
import { GalleryBlock } from "./extensions/GalleryBlock";
import { BeforeAfterBlock } from "./extensions/BeforeAfterBlock";
import { ResizableImage } from "./extensions/ResizableImage";
import type { RelatedReadingOption } from "@/lib/relatedReadings";
import { EditorBlockContext, type AssessmentPreview } from "./EditorBlockContext";
import styles from "./RichTextEditor.module.css";

const lowlight = createLowlight(common);

type RichTextEditorProps = {
  name: string;
  defaultValue?: string;
  placeholder?: string;
  onContentChange?: (html: string) => void;
  relatedReadings?: RelatedReadingOption[];
  toolbarAddon?: ReactNode;
  allowAssessment?: boolean;
  assessmentPreview?: AssessmentPreview;
  onEditAssessment?: () => void;
  /** Keep uploaded media local when demonstrating the editor. */
  previewOnly?: boolean;
};

type BlockType = "paragraph" | "eyebrow" | "h1" | "h2" | "h3" | "quote" | "code";

type ToolbarIconName =
  | "bold"
  | "italic"
  | "link"
  | "bulleted-list"
  | "ordered-list"
  | "image"
  | "code"
  | "more"
  | "compare" | "gallery" | "callout" | "related-reading" | "separator" | "assessment"
  | "chevron-down";

function ToolbarIcon({ name }: { name: ToolbarIconName }) {
  return (
    <svg className={styles.toolbarIcon} aria-hidden="true" viewBox="0 0 24 24">
      <use href={`/assets/editor-toolbar-icons.svg#${name}`} />
    </svg>
  );
}

function readToolbarState(editor: Editor | null) {
  let hasAssessment = false;
  editor?.state.doc.descendants((node) => {
    if (node.type.name === "assessmentBlock") hasAssessment = true;
  });
  return {
    bold: editor?.isActive("bold") ?? false,
    italic: editor?.isActive("italic") ?? false,
    bulletList: editor?.isActive("bulletList") ?? false,
    hasAssessment,
    orderedList: editor?.isActive("orderedList") ?? false,
    codeBlock: editor?.isActive("codeBlock") ?? false,
    inlineCode: editor?.isActive("code") ?? false,
    callout: editor?.isActive("callout") ?? false,
    calloutVariant: (editor?.getAttributes("callout").variant as "note" | "decision" | "outcome" | "constraint" | undefined) ?? "note",
    mediaType: editor?.isActive("image") ? "image" : "",
    mediaVariant: (editor?.getAttributes("image").mediaVariant as "contained" | "wide" | "bleed" | undefined) || "contained",
    blockType: (editor?.isActive("codeBlock") || editor?.isActive("code")
      ? "code"
      : editor?.isActive("paragraph", { className: "label-eyebrow" })
      ? "eyebrow"
      : editor?.isActive("heading", { level: 1 })
      ? "h1"
      : editor?.isActive("heading", { level: 2 })
        ? "h2"
        : editor?.isActive("heading", { level: 3 })
          ? "h3"
          : editor?.isActive("blockquote")
            ? "quote"
            : "paragraph") as BlockType,
  };
}

// Body-copy editor for case studies and articles. Outputs HTML into a
// hidden input so the surrounding native <form method="POST"> still works
// unchanged — this component only needs to keep that input in sync.
export function RichTextEditor({
  name,
  defaultValue = "",
  placeholder = "Write the full story…",
  onContentChange,
  relatedReadings = [],
  toolbarAddon,
  allowAssessment = false,
  assessmentPreview,
  onEditAssessment,
  previewOnly = false,
}: RichTextEditorProps) {
  const demoUrls = useRef<string[]>([]);
  useEffect(() => () => { demoUrls.current.forEach((url) => URL.revokeObjectURL(url)); }, []);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const typeStyleRef = useRef<HTMLDivElement>(null);
  const [typeStyleOpen, setTypeStyleOpen] = useState(false);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [toolbarOverflowed, setToolbarOverflowed] = useState(false);
  const [toolbarCompact, setToolbarCompact] = useState(false);
  const [toolbarHidden, setToolbarHidden] = useState(false);
  const [elementControlsAnchor, setElementControlsAnchor] = useState<{ top: number; left: number; width: number } | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        link: false,
        codeBlock: false,
        blockquote: false,
        paragraph: false,
      }),
      StyledParagraph,
      CalloutBlock,
      RelatedInsightBlock.configure({ readings: relatedReadings }),
      GalleryBlock,
      BeforeAfterBlock,
      AssessmentBlock,
      Link.configure({ openOnClick: false }),
      AttributedBlockquote,
      InteractiveCodeBlock.configure({ lowlight }),
      ResizableImage,
      Placeholder.configure({ placeholder }),
      AccentMark,
    ],
    content: defaultValue,
    editorProps: {
      attributes: { class: styles.content },
      handleKeyDown: (view, event) => {
        if (!(event.key.toLowerCase() === "a" && (event.metaKey || event.ctrlKey))) {
          return false;
        }

        const { state } = view;
        const { $from } = state.selection;
        if ($from.parent.type.name === "codeBlock") {
          event.preventDefault();
          view.dispatch(
            state.tr.setSelection(
              TextSelection.create(state.doc, $from.start($from.depth), $from.end($from.depth))
            )
          );
          return true;
        }

        // Make the outside-editor shortcut explicitly include every block,
        // including live code blocks and images.
        event.preventDefault();
        view.dispatch(state.tr.setSelection(new AllSelection(state.doc)));
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      if (hiddenInputRef.current) {
        hiddenInputRef.current.value = editor.getHTML();
      }
      onContentChange?.(editor.getHTML());
    },
  });

  // useEditor's host component doesn't re-render on every transaction by
  // default (a deliberate perf change in modern @tiptap/react) — reading
  // editor.isActive(...) straight in the render body would only ever
  // reflect whatever it was on the last content-changing update, not the
  // current cursor position. useEditorState subscribes properly so the
  // toolbar (active marks, the block-type dropdown) tracks selection too.
  const toolbarState = useEditorState({
    editor,
    selector: ({ editor }) => readToolbarState(editor),
  });

  useEffect(() => {
    if (editor && hiddenInputRef.current) {
      hiddenInputRef.current.value = editor.getHTML();
    }
  }, [editor]);

  useEffect(() => {
    if (!typeStyleOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!typeStyleRef.current?.contains(event.target as Node)) {
        setTypeStyleOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [typeStyleOpen]);

  useEffect(() => {
    const toolbar = toolbarRef.current;
    if (!toolbar) return;

    const updateOverflow = () => {
      // Narrow editors need multiple rows: the essential controls and draft
      // actions alone can be wider than a phone, even after inserts are hidden.
      setToolbarCompact(toolbar.clientWidth < 768);
      if (toolbar.clientWidth >= 768) setToolbarHidden(false);
      setToolbarOverflowed(false);
    };

    updateOverflow();
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, [editor, toolbarOverflowed]);

  useEffect(() => {
    if (!editor) return;
    const updateAnchor = () => {
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      const { selection } = editor.state;
      const names = new Set(["image", "callout"]);
      let position: number | null = null;
      if (selection instanceof NodeSelection && names.has(selection.node.type.name)) position = selection.from;
      else for (let depth = selection.$from.depth; depth > 0; depth--) {
        if (names.has(selection.$from.node(depth).type.name)) { position = selection.$from.before(depth); break; }
      }
      const node = position === null ? null : editor.view.nodeDOM(position);
      if (!(node instanceof HTMLElement)) { setElementControlsAnchor(null); return; }
      const bounds = node.getBoundingClientRect();
      const outer = wrapper.getBoundingClientRect();
      const content = editor.view.dom.getBoundingClientRect();
      setElementControlsAnchor({ top: bounds.bottom - outer.top + 8, left: content.left - outer.left, width: content.width });
    };
    editor.on("selectionUpdate", updateAnchor);
    editor.on("update", updateAnchor);
    window.addEventListener("resize", updateAnchor);
    updateAnchor();
    return () => { editor.off("selectionUpdate", updateAnchor); editor.off("update", updateAnchor); window.removeEventListener("resize", updateAnchor); };
  }, [editor]);

  useEffect(() => {
    if (!editor || !toolbarCompact) return;
    const mobile = window.matchMedia("(max-width: 767px)");
    let lastTop = wrapperRef.current?.getBoundingClientRect().top ?? 0;
    let frame = 0;
    const update = () => {
      frame = 0;
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      const bounds = wrapper.getBoundingClientRect();
      if (!mobile.matches || bounds.top >= 0 || bounds.bottom <= 0) setToolbarHidden(false);
      else if (bounds.top < lastTop - 3 && !toolbarRef.current?.contains(document.activeElement)) setToolbarHidden(true);
      else if (bounds.top > lastTop + 3) setToolbarHidden(false);
      if (Math.abs(bounds.top - lastTop) > 3) lastTop = bounds.top;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, true);
    mobile.addEventListener("change", update);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      mobile.removeEventListener("change", update);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [editor, toolbarCompact]);

  if (!editor) {
    return (
      <textarea
        name={name}
        defaultValue={defaultValue}
        className={styles.content}
      />
    );
  }

  // useEditorState types as nullable (matching the case where editor
  // itself is null) — editor is confirmed non-null above, so this is
  // just narrowing the type, not a real fallback path.
  const state = toolbarState ?? readToolbarState(editor);

  // clearNodes() first so switching types REPLACES the current block
  // instead of wrapping it (e.g. Quote -> Code -> Quote would otherwise
  // nest a second blockquote around the first instead of just being one).
  const setBlockType = (value: BlockType) => {
    const chain = editor.chain().focus().clearNodes();
    switch (value) {
      case "eyebrow":
        chain.setNode("paragraph", { className: "label-eyebrow" }).run();
        break;
      case "h1":
        chain.setHeading({ level: 1 }).run();
        break;
      case "h2":
        chain.setHeading({ level: 2 }).run();
        break;
      case "h3":
        chain.setHeading({ level: 3 }).run();
        break;
      case "quote":
        chain.setBlockquote().run();
        break;
      case "code":
        chain.setCodeBlock().updateAttributes("codeBlock", { interactive: true }).run();
        break;
      default:
        chain.setParagraph().run();
    }
  };

  const handleImageFile = async (file: File) => {
    if (previewOnly) { const url = URL.createObjectURL(file); demoUrls.current.push(url); editor.chain().focus().setImage({ src: url }).run(); return; }
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      window.alert(data.error ?? "Image upload failed.");
      return;
    }
    editor.chain().focus().setImage({ src: data.url }).run();
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    if (previewOnly) { const url = URL.createObjectURL(file); demoUrls.current.push(url); return url; }
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error ?? "Image upload failed.");
    }
    return typeof data.url === "string" ? data.url : null;
  };

  const insertMediaBlock = (type: "imageGallery" | "beforeAfter") => {
    const { $to, to } = editor.state.selection;
    const position = $to.depth ? $to.after(1) : to;
    const attrs = type === "imageGallery"
      ? { images: encodeURIComponent(JSON.stringify([])), mediaVariant: "wide" }
      : { comparison: encodeURIComponent(JSON.stringify({ before: { src: "", alt: "Before" }, after: { src: "", alt: "After" } })), mediaVariant: "wide" };
    editor.chain().insertContentAt(position, { type, attrs }).focus().run();
    setInsertMenuOpen(false);
  };

  const insertRelatedReading = () => {
    const reading = relatedReadings[0];
    if (!reading) return;
    const { $to, to } = editor.state.selection;
    const position = $to.depth ? $to.after(1) : to;
    editor.chain().insertContentAt(position, { type: "relatedInsight", attrs: { slug: reading.slug, title: reading.title, contentType: reading.contentType } }).focus().run();
    setInsertMenuOpen(false);
  };

  const handleLink = () => {
    const href = window.prompt("Enter a URL", editor.getAttributes("link").href || "https://");
    if (href) editor.chain().focus().setLink({ href }).run();
  };

  const insertCallout = () => {
    editor.chain().focus().insertContent({ type: "callout", attrs: { variant: "note", title: "Note" }, content: [{ type: "paragraph" }] }).run();
    setInsertMenuOpen(false);
  };

  const showOrInsertAssessment = () => {
    setInsertMenuOpen(false);
    let position: number | null = null;
    editor.state.doc.descendants((node, pos) => {
      if (position === null && node.type.name === "assessmentBlock") position = pos;
    });
    if (position === null) {
      editor.chain().focus().insertContent({ type: "assessmentBlock" }).run();
      return;
    }
    editor.chain().focus(undefined, { scrollIntoView: false }).setNodeSelection(position).run();
    const element = editor.view.nodeDOM(position);
    if (element instanceof HTMLElement) element.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "center" });
  };

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <div
        ref={toolbarRef}
        className={`${styles.toolbar} ${toolbarOverflowed ? styles.toolbarOverflowed : ""} ${toolbarCompact ? styles.toolbarCompact : ""} ${toolbarCompact && toolbarHidden ? styles.toolbarHidden : ""}`}
      >
        <div className={styles.toolbarSelectWrap} ref={typeStyleRef}>
          <button
            type="button"
            className={styles.toolbarSelect}
            onClick={() => setTypeStyleOpen((open) => !open)}
            aria-label="Text style"
            aria-expanded={typeStyleOpen}
            aria-haspopup="listbox"
            title="Text style"
          >
            <span>{state.blockType === "paragraph"
              ? "Paragraph"
              : state.blockType === "quote"
                ? "Quote"
              : state.blockType === "code"
                  ? "Code"
              : state.blockType === "eyebrow"
                    ? "Eyebrow"
                  : state.blockType.toUpperCase()}</span>
            <ToolbarIcon name="chevron-down" />
          </button>
        {typeStyleOpen && (
            <div className={styles.toolbarMenu} role="listbox" aria-label="Text style options">
              {([
                ["h1", "Heading 1"],
                ["h2", "Heading 2"],
                ["h3", "Heading 3"],
                ["paragraph", "Paragraph"],
                ["quote", "Quote"],
                ["code", "Code"],
              ] as [BlockType, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="option"
                  aria-selected={state.blockType === value}
                  className={`${styles.toolbarMenuButton} ${
                    state.blockType === value ? styles.toolbarButtonActive : ""
                  }`}
                  onClick={() => {
                    if (value === "code") {
                      editor.chain().focus().toggleCode().run();
                    } else {
                      setBlockType(value);
                    }
                    setTypeStyleOpen(false);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className={styles.toolbarDivider} />
        <button
          type="button"
          className={`${styles.toolbarButton} ${
            state.bold ? styles.toolbarButtonActive : ""
          }`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          aria-label="Bold"
        >
          <ToolbarIcon name="bold" /><span>Bold</span>
        </button>
        <button
          type="button"
          className={`${styles.toolbarButton} ${
            state.italic ? styles.toolbarButtonActive : ""
          }`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          aria-label="Italic"
        >
          <ToolbarIcon name="italic" /><span>Italic</span>
        </button>
        <button type="button" className={styles.toolbarButton} onClick={handleLink} aria-label="Add link"><ToolbarIcon name="link" /><span>Link</span></button>
        <span className={styles.toolbarDivider} />
        <button
          type="button"
          className={`${styles.toolbarButton} ${
            state.bulletList ? styles.toolbarButtonActive : ""
          }`}
          onClick={() => {
            const chain = editor.chain().focus();
            // Turning a list off is a plain toggle; turning one on from
            // inside a quote/heading/code block clears that wrapper first
            // so the list replaces it instead of wrapping around it.
            if (!state.bulletList) chain.clearNodes();
            chain.toggleBulletList().run();
          }}
          aria-label="Bullet list"
        >
          <ToolbarIcon name="bulleted-list" /><span>Bullet list</span>
        </button>
        <button
          type="button"
          className={`${styles.toolbarButton} ${
            state.orderedList ? styles.toolbarButtonActive : ""
          }`}
          onClick={() => {
            const chain = editor.chain().focus();
            if (!state.orderedList) chain.clearNodes();
            chain.toggleOrderedList().run();
          }}
          aria-label="Numbered list"
        >
          <ToolbarIcon name="ordered-list" /><span>Numbered list</span>
        </button>
        <button
          type="button"
          className={styles.toolbarButton}
          onClick={() => {
            const { $to, to } = editor.state.selection;
            const position = $to.depth ? $to.after(1) : to;
            editor.chain().focus().insertContentAt(position, { type: "codeBlock", attrs: { interactive: true } }, { updateSelection: false }).setTextSelection(position + 1).run();
          }}
          aria-label="Insert code block"
        >
          <ToolbarIcon name="code" /><span>Live code</span>
        </button>
        <span className={styles.toolbarDivider} />
        <button
          type="button"
          className={styles.toolbarButton}
          onClick={() => fileInputRef.current?.click()}
          aria-label="Insert image"
        >
          <ToolbarIcon name="image" /><span>Image</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleImageFile(file);
            e.target.value = "";
          }}
          />
        <button
          type="button"
          className={`${styles.toolbarButton} ${styles.overflowable}`}
          onClick={() => insertMediaBlock("beforeAfter")}
          aria-label="Insert before and after comparison"
        >
          <ToolbarIcon name="compare" /><span>Comparison</span>
        </button>
        <button type="button" className={`${styles.toolbarButton} ${styles.overflowable}`} onClick={() => insertMediaBlock("imageGallery")} aria-label="Insert image gallery"><ToolbarIcon name="gallery" /><span>Gallery</span></button>
        <button type="button" className={`${styles.toolbarButton} ${styles.overflowable}`} onClick={insertCallout} aria-label="Insert callout"><ToolbarIcon name="callout" /><span>Callout</span></button>
        {relatedReadings.length > 0 && <button type="button" className={`${styles.toolbarButton} ${styles.overflowable}`} onClick={insertRelatedReading} aria-label="Insert related reading"><ToolbarIcon name="related-reading" /><span>Related</span></button>}
        {allowAssessment && <button type="button" className={`${styles.toolbarButton} ${styles.overflowable}`} onClick={showOrInsertAssessment} aria-label={state.hasAssessment ? "Go to assessment" : "Insert assessment"}><ToolbarIcon name="assessment" /><span>Assessment</span></button>}
        <button
          type="button"
          className={`${styles.toolbarButton} ${styles.overflowable}`}
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          aria-label="Insert separator"
        >
          <ToolbarIcon name="separator" /><span>Separator</span>
        </button>
        {toolbarOverflowed && (
          <button
            type="button"
            className={styles.toolbarButton}
            onClick={() => setInsertMenuOpen((open) => !open)}
            aria-label="More insert options"
            title="More insert options"
            aria-expanded={insertMenuOpen}
            aria-haspopup="menu"
          >
            <ToolbarIcon name="more" />
          </button>
        )}
        {toolbarOverflowed && insertMenuOpen && <div className={styles.insertMenu} role="menu">
          <button type="button" role="menuitem" onClick={() => insertMediaBlock("beforeAfter")}>Comparison</button>
          <button type="button" role="menuitem" onClick={() => insertMediaBlock("imageGallery")}>Gallery</button>
          <button type="button" role="menuitem" onClick={insertCallout}>Callout</button>
          {relatedReadings.length > 0 && <button type="button" role="menuitem" onClick={insertRelatedReading}>Related reading</button>}
          {allowAssessment && <button type="button" role="menuitem" onClick={showOrInsertAssessment}>{state.hasAssessment ? "Go to assessment" : "Insert assessment"}</button>}
          <button type="button" role="menuitem" onClick={() => { setInsertMenuOpen(false); editor.chain().focus().setHorizontalRule().run(); }}>Separator</button>
        </div>}
        {toolbarAddon && <div className={styles.toolbarAddon}>{toolbarAddon}</div>}
      </div>
      {elementControlsAnchor && (state.mediaType || state.callout) && <div className={styles.elementControls} style={elementControlsAnchor} aria-label="Selected element settings">
        {state.mediaType && <label className={styles.runtimeControl}>
          <span>Media width</span>
          <select
            value={state.mediaVariant}
            aria-label="Media width"
            onChange={(event) => editor.chain().updateAttributes(state.mediaType, { mediaVariant: event.target.value }).run()}
          >
            <option value="contained">Contained</option>
            <option value="wide">Wide</option>
            <option value="bleed">Full bleed</option>
          </select>
        </label>}
        {state.callout && <label className={styles.runtimeControl}>
          <span>Callout type</span>
          <select
            value={state.calloutVariant}
            aria-label="Callout type"
            onChange={(event) => {
              const variant = event.target.value as "note" | "decision" | "outcome" | "constraint";
              const title = variant.charAt(0).toUpperCase() + variant.slice(1);
              editor.chain().updateAttributes("callout", { variant, title }).run();
            }}
          >
            <option value="note">Note</option>
            <option value="decision">Decision</option>
            <option value="outcome">Outcome</option>
            <option value="constraint">Constraint</option>
          </select>
        </label>}
      </div>}
      <div onMouseDownCapture={() => setTypeStyleOpen(false)}>
        <EditorBlockContext.Provider value={{ uploadImage, assessment: assessmentPreview, editAssessment: onEditAssessment }}><EditorContent editor={editor} /></EditorBlockContext.Provider>
      </div>
      <input
        ref={(element) => {
          hiddenInputRef.current = element;
          if (element && editor) {
            element.value = editor.getHTML();
          }
        }}
        type="hidden"
        name={name}
        defaultValue={defaultValue}
      />
    </div>
  );
}
