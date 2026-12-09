export type CvSkill = { id: string; name: string; purposeIds: string[] };
export type CvSkillCategory = { id: string; name: string; skills: CvSkill[] };

const validId = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(value);

export function parseCvSkills(value: unknown): CvSkillCategory[] {
  if (!Array.isArray(value) || value.length > 100) throw new Error("Invalid skill categories.");
  const categoryIds = new Set<string>();
  const categoryNames = new Set<string>();
  const skillIds = new Set<string>();
  return value.map((item: unknown) => {
    if (!item || typeof item !== "object") throw new Error("Invalid skill category.");
    const { id, name, skills } = item as Record<string, unknown>;
    if (!validId(id) || categoryIds.has(id) || typeof name !== "string" || !name.trim() || name.trim().length > 100 || categoryNames.has(name.trim().toLowerCase()) || !Array.isArray(skills) || skills.length > 200) throw new Error("Give every category a unique name of up to 100 characters.");
    categoryIds.add(id); categoryNames.add(name.trim().toLowerCase());
    const names = new Set<string>();
    return { id, name: name.trim(), skills: skills.map((skill: unknown) => {
      if (!skill || typeof skill !== "object") throw new Error("Invalid skill.");
      const { id: skillId, name: skillName, purposeIds } = skill as Record<string, unknown>;
      if (!validId(skillId) || skillIds.has(skillId) || typeof skillName !== "string" || !skillName.trim() || skillName.trim().length > 100 || names.has(skillName.trim().toLowerCase()) || !Array.isArray(purposeIds) || purposeIds.length > 100 || !purposeIds.every(validId)) throw new Error("Skills must have unique names within each category and use valid purposes.");
      skillIds.add(skillId); names.add(skillName.trim().toLowerCase());
      return { id: skillId, name: skillName.trim(), purposeIds: [...new Set(purposeIds)] as string[] };
    }) };
  });
}

export function readCvSkills(value: string | null | undefined): CvSkillCategory[] {
  try { return parseCvSkills(JSON.parse(value || "[]")); } catch { return []; }
}
