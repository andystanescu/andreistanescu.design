"use client";

import { useEffect, useState } from "react";
import type { CvDraft } from "@/lib/cvDraft";
import admin from "@/app/admin/(dashboard)/admin.module.css";
import styles from "./CvDraftEditor.module.css";

export function DraftPdf({ draft, purpose, libraryVersion }: { draft: CvDraft; purpose: string; libraryVersion: string }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function generate() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/about/cv/pdf", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, purpose, libraryVersion }),
      });
      if (!response.ok) throw new Error(response.status < 500 ? await response.text() : "Could not generate the PDF.");
      setUrl(URL.createObjectURL(await response.blob()));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not generate the PDF.");
    } finally { setLoading(false); }
  }

  return <div className={styles.group}>
    <div className={styles.actions}>
      <button type="button" disabled={loading} className={admin.secondaryButton} onClick={() => url ? setUrl("") : void generate()}>
        {loading ? "Preparing PDF…" : url ? "Close PDF preview" : "Preview PDF pages"}
      </button>
      {url && <a href={url} download="CV-draft.pdf">Download draft PDF</a>}
    </div>
    {error && <p role="alert">{error}</p>}
    {url && <iframe className={styles.pdf} title="Draft CV PDF" src={url} />}
  </div>;
}
