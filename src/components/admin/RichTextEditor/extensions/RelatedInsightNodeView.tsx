"use client";

import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { RelatedInsightCardView } from "@/components/RelatedInsightCard/RelatedInsightCardView";
import type { RelatedReadingOption } from "@/lib/relatedReadings";
import styles from "../RichTextEditor.module.css";

export function RelatedInsightNodeView({ node, updateAttributes, extension }: NodeViewProps) {
  const readings = extension.options.readings as RelatedReadingOption[];
  const selected = readings.find((item) => item.slug === node.attrs.slug && item.contentType === node.attrs.contentType);
  const current = `${node.attrs.contentType}:${node.attrs.slug}`;

  return <NodeViewWrapper className={styles.relatedReadingFrame} contentEditable={false} data-related-reading-block="true">
    {selected ? <RelatedInsightCardView slug={selected.slug} title={selected.title} contentType={selected.contentType} minutes={selected.minutes ?? 1} thumbnail={selected.thumbnail} preview /> : <div className={styles.relatedReadingUnavailable} role="status">This related item is no longer available on the public site. Choose another item.</div>}
    <details className={styles.liveCodeSettings}>
      <summary>Change related reading</summary>
      <div className={styles.relatedReadingSettings}>
        <label className={styles.runtimeControl}><span>Related reading</span><select aria-label="Change related reading" className={styles.relatedInsightSelect} value={selected ? current : ""} onChange={(event) => {
          const reading = readings.find((item) => `${item.contentType}:${item.slug}` === event.target.value);
          if (reading) updateAttributes({ slug: reading.slug, title: reading.title, contentType: reading.contentType });
        }}>
          {!selected && <option value="">Select related reading</option>}
          <optgroup label="Articles">{readings.filter((item) => item.contentType === "article").map((item) => <option key={`article:${item.slug}`} value={`article:${item.slug}`}>{item.title}</option>)}</optgroup>
          <optgroup label="Case studies">{readings.filter((item) => item.contentType === "case_study").map((item) => <option key={`case_study:${item.slug}`} value={`case_study:${item.slug}`}>{item.title}</option>)}</optgroup>
        </select></label>
      </div>
    </details>
  </NodeViewWrapper>;
}
