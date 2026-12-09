import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseCvSkills } from "@/lib/cvSkills";
import { readCvPurposes } from "@/lib/cvHighlights";

export async function POST(request: NextRequest) {
  try {
    const categories = parseCvSkills(await request.json());
    const row = db.prepare("SELECT value FROM settings WHERE key = 'cv_purposes'").get() as { value: string } | undefined;
    const purposeIds = new Set(readCvPurposes(row?.value).map((purpose) => purpose.id));
    if (categories.some((category) => category.skills.some((skill) => skill.purposeIds.some((id) => !purposeIds.has(id))))) return NextResponse.json({ error: "A selected purpose no longer exists. Refresh the page and try again." }, { status: 400 });
    db.prepare("INSERT INTO settings (key, value) VALUES ('about_cv_skills', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(categories));
    return NextResponse.json({ categories });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save skills." }, { status: 400 });
  }
}
