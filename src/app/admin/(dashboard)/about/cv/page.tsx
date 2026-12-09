import { AboutAdminHeader } from "@/components/admin/AboutAdminHeader/AboutAdminHeader";
import { CvPurposeManager } from "@/components/admin/CvPurposeManager/CvPurposeManager";
import { db } from "@/lib/db";
import { readCvPurposes } from "@/lib/cvHighlights";
import styles from "../../admin.module.css";

export const dynamic = "force-dynamic";

export default function CvEditorPage() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'cv_purposes'").get() as { value: string } | undefined;
  return <>
    <AboutAdminHeader active="/admin/about/cv" />
    <div className={styles.aboutTabContent}>
      <CvPurposeManager initialPurposes={readCvPurposes(row?.value)} />
    </div>
  </>;
}
