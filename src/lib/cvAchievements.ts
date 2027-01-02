import { db } from "@/lib/db";
import { parseAchievements, parseRoleAchievements, readCvHighlights, type RoleAchievement } from "./cvHighlights";

const key = "about_cv_achievements";

export function roleAchievements(): RoleAchievement[] {
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return parseRoleAchievements(JSON.parse(row?.value ?? "{}"));
}

// Called inside the employment transaction. Never infer a role from the company.
export function saveAchievements(experienceId: string, field: FormDataEntryValue | null) {
  if (field === null) return;
  const items = parseAchievements(JSON.parse(String(field)));
  const records: Record<string, typeof items> = {};
  const taken = new Set(items.map(item => item.id));
  for (const { experienceId: owner, ...item } of roleAchievements()) {
    if (owner === experienceId) continue;
    if (taken.has(item.id)) throw new Error("Achievement already assigned to another role.");
    (records[owner] ??= []).push(item);
  }
  if (items.length) records[experienceId] = items;
  db.prepare("INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
    .run(key, JSON.stringify(records));
}

export function achievementOptions(roleId?: number) {
  const items = roleAchievements();
  const assigned = new Set(items.map(item => item.id));
  const studies = db.prepare("SELECT id,title,cv_highlights,published FROM case_studies ORDER BY title").all() as
    Array<{ id: number; title: string; cv_highlights: string; published: number }>;
  return {
    initial: items.filter(item => item.experienceId === String(roleId)),
    studies: studies.map(({ id, title }) => ({ id, title })),
    pending: studies.filter(study => study.published).flatMap(study =>
      readCvHighlights(study.cv_highlights).filter(h => h.text).map(h => ({
        id: "study:" + study.id + ":" + h.id, caseStudyId: study.id, title: "", description: h.text,
      })).filter(item => !assigned.has(item.id))),
  };
}
