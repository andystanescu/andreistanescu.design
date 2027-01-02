import { notFound } from "next/navigation";
import { publishedCv } from "@/lib/cvPublication";
import { getSettings } from "@/lib/settings";
import { personaliseCv } from "@/lib/cvDraft";
import { CvDraftPreview } from "@/components/admin/CvDraftEditor/CvDraftPreview";
import { Button } from "@/components/Button/Button";
import { CvPurposeSelect, CvPreviewEvents, PdfPreview } from "./CvPurposeSelect";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Curriculum vitae", robots: { index: false } };

export default async function PublicCv({ searchParams }: { searchParams: Promise<{ purpose?: string }> }) {
  const publication = publishedCv();
  if (!publication) notFound();
  const { purposes, draft, sources, author } = publication;
  const { purpose } = await searchParams;
  const chosen = purposes.find(item => item.id === purpose);
  const selected = chosen?.id ?? "";
  const pdf = "/api/cv/pdf?purpose=" + encodeURIComponent(selected);
  return <main className={styles.cv}>
    <nav aria-label="CV options">
      <Button href="/about" variant="tertiary">← About me</Button>
      {purposes.length > 0 && <CvPurposeSelect purposes={purposes.map(({ id, name }) => ({ id, name }))} selected={selected} />}
      <Button href={pdf} download>{chosen ? "Download personalised PDF" : "Download PDF"}</Button>
    </nav>
    <header className={styles.intro}>
      <h1 className="heading-02">{chosen ? chosen.name : "Standard CV"}</h1>
      {chosen && <a className="label-button" href={getSettings().about_cv ? "/api/cv-download" : "/api/cv/pdf"} download>Download standard CV</a>}
      {purpose && !chosen && <p role="status">This purpose is no longer available. You’re viewing the standard CV.</p>}
    </header>
    <CvPreviewEvents selected={selected} />
    <PdfPreview className={styles.pdf} selected={selected} url={pdf} />
    <CvDraftPreview draft={personaliseCv(draft, sources, selected, chosen)} sources={sources} author={author} />
  </main>;
}
