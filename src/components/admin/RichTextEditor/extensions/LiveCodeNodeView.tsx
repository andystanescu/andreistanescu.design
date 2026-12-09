"use client";

import { useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { LiveComponentBlock } from "@/components/LiveComponentBlock/LiveComponentBlock";
import styles from "../RichTextEditor.module.css";

/** The editable content remains ProseMirror text, so the saved HTML is unchanged. */
export function LiveCodeNodeView({ node, updateAttributes, editor, getPos }: NodeViewProps) {
  const [view, setView] = useState<"code" | "preview">(node.textContent.trim() ? "preview" : "code");
  const code = node.textContent;
  const runtime = (node.attrs.runtime || "auto") as "auto" | "react" | "html" | "static";

  function switchView(next: "code" | "preview") {
    const position = getPos();
    if (typeof position === "number") {
      if (next === "preview") editor.commands.setNodeSelection(position);
      else {
        editor.commands.setTextSelection(position + 1);
        requestAnimationFrame(() => editor.commands.focus());
      }
    }
    setView(next);
  }

  return <NodeViewWrapper className={styles.liveCodeBlock} data-live-code-block="true">
    <div className={styles.liveCodeHeader} contentEditable={false}>
      <span className={styles.liveCodeLabel}>Live code</span>
      <div className={styles.liveCodeViews} aria-label="Live code view">
        <button type="button" aria-pressed={view === "code"} onClick={() => switchView("code")}>Code</button>
        <button type="button" aria-pressed={view === "preview"} onClick={() => switchView("preview")}>Preview</button>
      </div>
    </div>
    <pre className={styles.liveCodeSource} hidden={view !== "code"}><NodeViewContent<"code"> as="code" /></pre>
    {view === "preview" && <div className={styles.liveCodePreview} contentEditable={false} aria-label="Live code preview">
      {code.trim() ? <LiveComponentBlock code={code} runtime={runtime} language={node.attrs.language || undefined} chrome="minimal" publicInline /> : <p className={styles.liveCodeEmpty}>Add code to see a preview.</p>}
    </div>}
    <details className={styles.liveCodeSettings} contentEditable={false}>
      <summary>Block settings</summary>
      <div className={styles.liveCodeSettingsFields}>
        <label className={styles.runtimeControl}><span>Preview as</span><select aria-label="Live code preview type" value={runtime} onChange={(event) => {
          const next = event.target.value as "auto" | "react" | "html" | "static";
          updateAttributes({ runtime: next, language: next === "react" ? "tsx" : next === "html" ? "html" : node.attrs.language || null });
        }}><option value="auto">Automatic</option><option value="react">React / TSX</option><option value="html">HTML / CSS / JS</option><option value="static">Static code</option></select></label>
        <label className={styles.runtimeControl}><span>Media width</span><select aria-label="Media width" value={node.attrs.mediaVariant || "wide"} onChange={(event) => updateAttributes({ mediaVariant: event.target.value })}><option value="contained">Contained</option><option value="wide">Wide</option><option value="bleed">Full bleed</option></select></label>
        <label className={styles.runtimeControl}><span>Label</span><input aria-label="Embed label" placeholder="Optional" value={node.attrs.embedLabel || ""} onChange={(event) => updateAttributes({ embedLabel: event.target.value })} /></label>
        <label className={styles.runtimeControl}><span>Help</span><input aria-label="Embed caption or help" placeholder="Optional" value={node.attrs.embedHelp || ""} onChange={(event) => updateAttributes({ embedHelp: event.target.value })} /></label>
      </div>
    </details>
  </NodeViewWrapper>;
}
