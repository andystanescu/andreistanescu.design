import { saveAchievements } from "@/lib/cvAchievements";
import { relativeRedirect } from "@/lib/relativeRedirect";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { updateCompanyAfterExperienceRename } from "@/lib/caseStudyCompany";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const form = await request.formData();
  const values = ["start_date", "end_date", "job_title", "company_name", "business_profile", "description"].map((key) => String(form.get(key) ?? "").trim());
  if (!values[0] || !values[2] || !values[3] || !values[4] || !values[5]) return relativeRedirect(`/admin/about-experiences/${id}`);
  const previous = db.prepare("SELECT company_name FROM about_experiences WHERE id = ?").get(id) as { company_name: string } | undefined;
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("UPDATE about_experiences SET start_date=?,end_date=?,job_title=?,company_name=?,business_profile=?,description=?,published=? WHERE id=?").run(...values, form.get("published") ? 1 : 0, id);
    if (previous) saveAchievements(String(Number(id)), form.get("achievements"));
    if (previous) updateCompanyAfterExperienceRename(db, previous.company_name, values[3]);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
  return relativeRedirect("/admin/about-experiences");
}
