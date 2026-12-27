import { AboutAdminHeader } from "@/components/admin/AboutAdminHeader/AboutAdminHeader";
import { CvDraftEditor } from "@/components/admin/CvDraftEditor/CvDraftEditor";
import { CV_DRAFT_KEY, populateCvSections, prepareCvDraft } from "@/lib/cvDraft";
import { cvLibraries, cvSetting, libraryRevision, publishedCv } from "@/lib/cvPublication";
import styles from "../../admin.module.css";

export const dynamic = "force-dynamic";

export default function CvEditorPage() {
  const draft = prepareCvDraft(cvSetting(CV_DRAFT_KEY));
  const libraries = cvLibraries();
  const sections = populateCvSections(draft.sections, libraries.sources);
  const published = publishedCv();
  return <>
    <AboutAdminHeader active="/admin/about/cv" />
    <div className={styles.aboutTabContent}>
      <CvDraftEditor initialDraft={{ ...draft, sections }} initialPurposes={libraries.purposes}
        sources={libraries.sources} author={libraries.author} initialBaseline={draft}
        initialPublication={published?.publishedAt ?? null} libraryVersion={libraryRevision(libraries)} />
    </div>
  </>;
}
