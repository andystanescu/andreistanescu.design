"use client";

import { getSessionId } from "@/lib/tabSession";

import type { CvPurpose } from "@/lib/cvHighlights";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button/Button";

function report(event: "cv_select" | "cv_preview" | "cv_pdf_preview", purpose: string) {
  void fetch("/api/analytics/cv", {
    method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, purpose, sessionId: getSessionId(), pageKey: location.pathname }),
  }).catch(() => {});
}

export function CvPreviewEvents({ selected }: { selected: string }) {
  const last = useRef<string | null>(null);
  useEffect(() => {
    function visible() {
      if (document.visibilityState !== "visible" || last.current === selected) return;
      last.current = selected;
      report("cv_preview", selected);
    }
    visible();
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, [selected]);
  return null;
}

export function PdfPreview({ selected, className, url }: { selected: string; className: string; url: string }) {
  const panel = useRef<HTMLDetailsElement>(null);
  const reported = useRef<string | null>(null);
  useEffect(() => {
    const details = panel.current;
    if (!details) return;
    function sync() {
      if (!details?.open) {
        reported.current = null;
      } else if (reported.current !== selected && document.visibilityState === "visible") {
        reported.current = selected;
        report("cv_pdf_preview", selected);
      }
    }
    // The native disclosure can open before React attaches its listeners.
    sync();
    details.addEventListener("toggle", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      details.removeEventListener("toggle", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [selected]);
  return <details ref={panel} className={className}>
    <summary>Preview PDF pages</summary>
    <iframe loading="lazy" title="CV PDF preview" src={url + "&preview=1#view=FitH"} />
  </details>;
}

export function CvChooser({ purposes, standard, label }: { purposes: CvPurpose[]; standard: string; label: string }) {
  const [purpose, setPurpose] = useState("");
  return <>
    <label className="label-button" htmlFor="cv-purpose">What are you interested in?</label>
    <p className="body-small" id="cv-purpose-help">Choose a purpose to preview a tailored CV, or select Not Sure for the standard CV.</p>
    <select name="purpose" id="cv-purpose" value={purpose} aria-describedby="cv-purpose-help"
      onChange={event => {
        setPurpose(event.currentTarget.value);
        report("cv_select", event.currentTarget.value);
      }}>
      <option value="">Not Sure</option>
      {purposes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    <Button href={purpose ? "/about/cv?purpose=" + encodeURIComponent(purpose) : standard} download={!purpose}>
      {purpose ? "Preview CV" : label}
    </Button>
  </>;
}

export function CvPurposeSelect({ purposes, selected }: { purposes: CvPurpose[]; selected: string }) {
  return <form action="/about/cv">
    <label>CV purpose
      <select name="purpose" defaultValue={selected} onChange={event => {
        report("cv_select", event.currentTarget.value);
        event.currentTarget.form?.requestSubmit();
      }}>
        <option value="">Standard CV</option>
        {purposes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
    <noscript><button type="submit">View CV</button></noscript>
  </form>;
}
