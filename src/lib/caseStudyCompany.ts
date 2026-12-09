import type { DatabaseSync } from "node:sqlite";

/** Companies are shared by their name across experience entries. */
export function getExperienceCompanies(db: DatabaseSync): string[] {
  return (db.prepare("SELECT TRIM(company_name) AS name FROM about_experiences WHERE TRIM(company_name) <> '' GROUP BY TRIM(company_name) COLLATE NOCASE ORDER BY name COLLATE NOCASE").all() as Array<{ name: string }>).map((row) => row.name);
}

export function validCaseStudyCompany(db: DatabaseSync, value: string, existing = ""): boolean {
  if (!value) return true;
  if (value === existing) return true;
  return getExperienceCompanies(db).includes(value);
}

/** Retain the connection when the last experience with a company name is renamed. */
export function updateCompanyAfterExperienceRename(db: DatabaseSync, previous: string, next: string): void {
  const oldName = previous.trim();
  const newName = next.trim();
  if (!oldName || !newName || oldName === newName) return;
  const remaining = db.prepare("SELECT 1 FROM about_experiences WHERE TRIM(company_name) = ? COLLATE NOCASE LIMIT 1").get(oldName);
  if (!remaining) db.prepare("UPDATE case_studies SET company_name = ? WHERE TRIM(company_name) = ? COLLATE NOCASE").run(newName, oldName);
}
