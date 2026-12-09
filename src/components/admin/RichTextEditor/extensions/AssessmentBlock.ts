import { Node as TiptapNode } from "@tiptap/core";
import styles from "../RichTextEditor.module.css";

export const AssessmentBlock = TiptapNode.create({
  name: "assessmentBlock", group: "block", atom: true, draggable: true,
  parseHTML() { return [{ tag: 'aside[data-assessment-block="true"]' }]; },
  renderHTML() { return ["aside", { "data-assessment-block": "true" }]; },
  addNodeView() {
    return () => {
      const element = document.createElement("aside");
      element.className = styles.galleryBlock;
      element.contentEditable = "false";
      element.textContent = "Assessment · drag to move or select and delete";
      return { dom: element };
    };
  },
});

