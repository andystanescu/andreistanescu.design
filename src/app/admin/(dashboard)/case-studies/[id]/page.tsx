import { roleAchievements } from "@/lib/cvAchievements";
import { getExistingTags } from "@/lib/existingTags";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { CaseStudy } from "@/data/caseStudies";
import { getCaseStudyMetrics } from "@/data/caseStudies";
import { CaseStudyEditor } from "@/components/admin/CaseStudyEditor/CaseStudyEditor";
import { getCaseStudyAssessment } from "@/data/caseStudies";
import { getSettings } from "@/lib/settings";
import { getRelatedReadingOptions } from "@/lib/relatedReadings";
import { getCategories, getCaseStudyCategoryIds } from "@/lib/categories";
import { readCvPurposes } from "@/lib/cvHighlights";
import { getExperienceCompanies } from "@/lib/caseStudyCompany";

export const dynamic = "force-dynamic";

export default async function EditCaseStudyPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const study = db
    .prepare("SELECT * FROM case_studies WHERE id = ?")
    .get(id) as CaseStudy | undefined;

  if (!study) {
    notFound();
  }
  // Database drivers can return objects with a null prototype. Normalize the
  // values before passing them across the Server/Client Component boundary.
  const clientStudy = { ...study, password_hashes: "[]" };
  const metrics = getCaseStudyMetrics(study).map((metric) => ({ ...metric }));
  const storedAssessment = getCaseStudyAssessment(study);
  const categories = getCategories();
  const assessment = {
    ...storedAssessment,
    scores: { ...storedAssessment.scores },
    primaryDrivers: [...storedAssessment.primaryDrivers],
    likelyEngagement: [...storedAssessment.likelyEngagement],
    conducted: [...storedAssessment.conducted],
    conductedEngagementIds: [...storedAssessment.conductedEngagementIds],
    engagements: storedAssessment.engagements ? Object.fromEntries(Object.entries(storedAssessment.engagements).map(([key, items]) => [key, items?.map((item) => ({ ...item })) ?? []])) : undefined,
  };
  let passwordEntries: Array<{ name: string; masked: string; revealable: boolean }> = [];
  try {
    const hashes = JSON.parse(study.password_hashes || "[]");
    passwordEntries = Array.isArray(hashes) ? hashes.map((entry, index) => ({ name: typeof entry === "object" && entry && "name" in entry && typeof entry.name === "string" ? entry.name : `Password ${index + 1}`, masked: "••••••••", revealable: Boolean(typeof entry === "object" && entry && typeof entry.encrypted === "string") })) : [];
  } catch { passwordEntries = []; }

  return (
    <>
      {error && <p style={{ color: "var(--border-error)" }}>{error}</p>}
      <CaseStudyEditor assignedHighlights={Object.fromEntries(roleAchievements()
        .filter(item => item.id.startsWith(`study:${study.id}:`))
        .map(item => [item.id.split(":")[2], item.experienceId]))} companies={getExperienceCompanies(db)} purposes={readCvPurposes((db.prepare("SELECT value FROM settings WHERE key = 'cv_purposes'").get() as { value: string } | undefined)?.value)} existingTags={getExistingTags()} study={clientStudy} metrics={metrics} assessment={assessment} categories={categories.map((category) => ({ ...category }))} selectedCategoryIds={getCaseStudyCategoryIds(study.id)} relatedReadings={getRelatedReadingOptions({ slug: study.slug, contentType: "case_study" })} passwordRequired={Boolean(study.password_required)} passwordEntries={passwordEntries} authorAvatarUrl={getSettings().about_hero_image} />
    </>
  );
}
