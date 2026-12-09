import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseCvPurposes, readCvHighlights, readCvPurposes } from "@/lib/cvHighlights";
import { readCvSkills } from "@/lib/cvSkills";

export async function GET() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'cv_purposes'").get() as { value: string } | undefined;
  return NextResponse.json({ purposes: readCvPurposes(row?.value) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  let purposes;
  try { purposes = parseCvPurposes(await request.json()); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid purposes." }, { status: 400 }); }
  const ids = new Set(purposes.map((purpose) => purpose.id));
  try {
    db.exec("BEGIN IMMEDIATE");
    const studies = db.prepare("SELECT cv_highlights FROM case_studies").all() as Array<{ cv_highlights: string }>;
    const skills = db.prepare("SELECT value FROM settings WHERE key = 'about_cv_skills'").get() as { value: string } | undefined;
    if (studies.some((study) => readCvHighlights(study.cv_highlights).some((highlight) => highlight.purposeIds.some((id) => !ids.has(id)))) || readCvSkills(skills?.value).some((category) => category.skills.some((skill) => skill.purposeIds.some((id) => !ids.has(id))))) {
      db.exec("ROLLBACK");
      return NextResponse.json({ error: "Remove this purpose from all case-study highlights and skills before deleting it." }, { status: 409 });
    }
    db.prepare("INSERT INTO settings (key, value) VALUES ('cv_purposes', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(purposes));
    db.exec("COMMIT");
    return NextResponse.json({ purposes });
  } catch {
    if (db.isTransaction) db.exec("ROLLBACK");
    return NextResponse.json({ error: "Could not save purposes." }, { status: 500 });
  }
}
