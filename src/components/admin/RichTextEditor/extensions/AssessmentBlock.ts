import { Node as TiptapNode } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { AssessmentNodeView } from "./AssessmentNodeView";

export const AssessmentBlock = TiptapNode.create({
  name: "assessmentBlock", group: "block", atom: true, draggable: true,
  parseHTML() { return [{ tag: 'aside[data-assessment-block="true"]' }]; },
  renderHTML() { return ["aside", { "data-assessment-block": "true" }]; },
  addNodeView() { return ReactNodeViewRenderer(AssessmentNodeView); },
});

