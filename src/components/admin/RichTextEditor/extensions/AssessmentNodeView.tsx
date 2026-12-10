"use client";

import { useContext } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { AssessmentDisclosure } from "@/app/work/[slug]/AssessmentDisclosure";
import { EngagementActivities } from "@/app/work/[slug]/EngagementActivities";
import caseStyles from "@/app/work/[slug]/case-study.module.css";
import { EditorBlockContext } from "../EditorBlockContext";
import styles from "../RichTextEditor.module.css";

export function AssessmentNodeView({ deleteNode }: NodeViewProps) {
  const { assessment, editAssessment } = useContext(EditorBlockContext);
  return <NodeViewWrapper className={styles.editorBlockFrame} contentEditable={false} data-assessment-preview="true">
    {assessment ? <AssessmentDisclosure overall={assessment.overall} interpretation={assessment.interpretation} dimensions={assessment.dimensions}>
      <section className={caseStyles.assessment}><h3 className="heading-03">Engagement activities</h3><EngagementActivities categories={assessment.categories} /></section>
    </AssessmentDisclosure> : <p className={styles.editorBlockEmpty}>Add assessment details to display this section.</p>}
    <div className={styles.editorBlockActions}>{editAssessment && <button type="button" onClick={editAssessment}>Edit assessment</button>}<button type="button" onClick={deleteNode}>Remove assessment</button></div>
  </NodeViewWrapper>;
}
