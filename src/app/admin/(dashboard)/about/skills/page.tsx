import { AboutAdminHeader } from "@/components/admin/AboutAdminHeader/AboutAdminHeader";
import { CvSkillsEditor } from "@/components/admin/CvSkillsEditor/CvSkillsEditor";
import { db } from "@/lib/db";
import { readCvPurposes } from "@/lib/cvHighlights";
import { readCvSkills } from "@/lib/cvSkills";
import styles from "../../admin.module.css";

export const dynamic = "force-dynamic";

export default function AboutSkillsPage() {
  const setting = db.prepare("SELECT value FROM settings WHERE key = ?");
  const get = (key: string) => (setting.get(key) as { value: string } | undefined)?.value;
  return <><AboutAdminHeader active="/admin/about/skills" /><div className={styles.aboutTabContent}><CvSkillsEditor initialCategories={readCvSkills(get("about_cv_skills"))} purposes={readCvPurposes(get("cv_purposes"))} /></div></>;
}
