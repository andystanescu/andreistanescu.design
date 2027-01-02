import { roleAchievements } from "./cvAchievements";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { getAllExperiencesAdmin } from "@/lib/about";
import { getSettings } from "@/lib/settings";
import { readCvSkills } from "@/lib/cvSkills";
import { readCvHighlights, readCvPurposes, type CvPurpose } from "@/lib/cvHighlights";
import { type CvDraft, type CvSources } from "@/lib/cvDraft";

export const CV_PUBLICATION_KEY = "about_cv_publication";

export function cvSetting(key: string) {
  return (db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined)?.value;
}

function publishedHighlights() {
  const studies = db.prepare("SELECT id, slug, title, company_name, cv_highlights FROM case_studies WHERE published = 1 ORDER BY position, id").all() as Array<{ id: number; slug: string; title: string; company_name: string; cv_highlights: string }>;
  return studies.flatMap((study) => readCvHighlights(study.cv_highlights).filter((highlight) => highlight.text).map((highlight) => ({
      id: `study:${study.id}:${highlight.id}`, legacyId: `${study.slug}:${highlight.id}`, title: study.title, context: study.company_name, description: highlight.text, purposeIds: highlight.purposeIds,
    })));
}

export function cvLibraries() {
  const purposes = readCvPurposes(cvSetting("cv_purposes"));
  const author = getSettings().author_name;
  const month = new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" });
  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.valueOf()) ? value : month.format(date);
  };
  const sources: CvSources = {
    experience: getAllExperiencesAdmin().map((role) => ({
      id: String(role.id), title: role.job_title, context: role.company_name,
      description: role.description, group: role.business_profile,
      startDate: role.start_date, endDate: role.end_date || "",
      dates: [formatDate(role.start_date), formatDate(role.end_date) || "Present"].filter(Boolean).join(" – "),
    })),
    skills: readCvSkills(cvSetting("about_cv_skills")).flatMap((category) => category.skills.map((skill) => ({
      id: skill.id, title: skill.name, context: "", group: category.name, purposeIds: skill.purposeIds,
    }))),
    work: publishedHighlights(),
  };
  const legacy = new Map(sources.work.map(item => [item.id, item]));
  const roles = new Map(sources.experience.map(role => [role.id, role]));
  for (const item of roleAchievements()) {
    const role = roles.get(item.experienceId);
    if (!role) continue;
    const previous = legacy.get(item.id);
    const source = { id: item.id, experienceId: role.id, title: item.title ?? "",
      context: role.context, description: item.description };
    if (previous) Object.assign(previous, source);
    else sources.work.push(source);
  }
  return { sources, purposes, author };
}

export function libraryRevision(libraries: ReturnType<typeof cvLibraries>) {
  return createHash("sha256").update(JSON.stringify([libraries.author, libraries.sources])).digest("hex");
}

type Publication = {
  presentationVersion?: number;
  publishedAt: string;
  draft: CvDraft;
  sources: CvSources;
  author: string;
  purposes: CvPurpose[];
};

export function publishedCv() {
  const raw = cvSetting(CV_PUBLICATION_KEY);
  if (!raw) return null;
  const publication = JSON.parse(raw) as Publication;
  if (!publication.presentationVersion) publication.draft.legacyPresentation = true;
  // Only check availability. Edits to the original text stay private until republished.
  const active = new Set(publishedHighlights().map(item => item.id));
  publication.sources.work = publication.sources.work.filter(item => item.experienceId || active.has(item.id));
  return publication;
}
