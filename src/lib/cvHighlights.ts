export type CvPurpose = { id: string; name: string; professionalTitle?: string; about?: string; achievementIds?: string[] };
export type CvHighlight = { id: string; text: string; purposeIds: string[] };

const validId = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(value);

export function parseCvPurposes(value: unknown): CvPurpose[] {
  if (!Array.isArray(value) || value.length > 100) throw new Error("Invalid purposes.");
  const ids = new Set<string>();
  const names = new Set<string>();
  return value.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Invalid purpose.");
    const { id, name } = item as Record<string, unknown>;
    if (!validId(id) || typeof name !== "string" || !name.trim() || name.trim().length > 100 || ids.has(id) || names.has(name.trim().toLowerCase())) throw new Error("Purpose names must be unique and contain 1–100 characters.");
    ids.add(id); names.add(name.trim().toLowerCase());
    const { professionalTitle, about, achievementIds } = item as Record<string, unknown>;
    if (professionalTitle !== undefined && (typeof professionalTitle !== "string" || professionalTitle.length > 160)) throw new Error("Invalid professional title.");
    if (about !== undefined && (typeof about !== "string" || about.length > 5000)) throw new Error("Invalid About text.");
    if (achievementIds !== undefined && (!Array.isArray(achievementIds) || achievementIds.length > 20000 ||
        !achievementIds.every(isAchievementId) || new Set(achievementIds).size !== achievementIds.length)) throw new Error("Invalid achievement selection.");
    return { id, name: name.trim(),
      ...(professionalTitle?.trim() ? { professionalTitle: professionalTitle.trim() } : {}),
      ...(about?.trim() ? { about: about.trim() } : {}),
      ...(achievementIds ? { achievementIds } : {}),
    };
  });
}

export function parseCvHighlights(value: unknown): CvHighlight[] {
  if (!Array.isArray(value) || value.length > 200) throw new Error("Invalid highlights.");
  const ids = new Set<string>();
  return value.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Invalid highlight.");
    const { id, text, purposeIds } = item as Record<string, unknown>;
    if (!validId(id) || ids.has(id) || typeof text !== "string" || text.length > 5000 || !Array.isArray(purposeIds) || purposeIds.length > 100 || !purposeIds.every(validId)) throw new Error("Invalid highlight.");
    ids.add(id);
    return { id, text: text.trim(), purposeIds: [...new Set(purposeIds)] as string[] };
  });
}

export function readCvPurposes(value: string | null | undefined): CvPurpose[] {
  try { return parseCvPurposes(JSON.parse(value || "[]")); } catch { return []; }
}

export function readCvHighlights(value: string | null | undefined): CvHighlight[] {
  try { return parseCvHighlights(JSON.parse(value || "[]")); } catch { return []; }
}

export type Achievement = { id: string; title?: string; description: string; caseStudyId?: number };
export type RoleAchievement = Achievement & { experienceId: string };

function isAchievementId(value: unknown): value is string {
  return validId(value) || (typeof value === "string" && /^study:\d+:[a-zA-Z0-9-]{1,64}$/.test(value));
}

export function parseAchievements(value: unknown): Achievement[] {
  if (!Array.isArray(value) || value.length > 200) throw new Error("Invalid achievements.");
  const seen = new Set<string>();
  return value.map(item => {
    const { id, title, description, caseStudyId } = item ?? {};
    if (!isAchievementId(id) || seen.has(id) || (title !== undefined && (typeof title !== "string" || title.length > 160)) ||
        typeof description !== "string" || !description.trim() || description.length > 5000 ||
        (caseStudyId !== undefined && (!Number.isSafeInteger(caseStudyId) || caseStudyId < 1))) throw new Error("Check each achievement description and case study.");
    seen.add(id);
    return { id, ...(title?.trim() ? { title: title.trim() } : {}), description: description.trim(), ...(caseStudyId ? { caseStudyId } : {}) };
  });
}

export function parseRoleAchievements(value: unknown): RoleAchievement[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid employment records.");
  const ids = new Set<string>();
  return Object.entries(value).flatMap(([experienceId, items]) => {
    if (!/^[1-9]\d*$/.test(experienceId)) throw new Error("Invalid employment ID.");
    return parseAchievements(items).map(item => {
      if (ids.has(item.id)) throw new Error("An achievement cannot belong to multiple roles.");
      ids.add(item.id);
      return { ...item, experienceId };
    });
  });
}
