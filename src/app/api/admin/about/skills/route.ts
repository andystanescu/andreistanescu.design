import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { parseCvSkills } from "@/lib/cvSkills";

export async function POST(request: NextRequest) {
  try {
    const categories = parseCvSkills(await request.json());
    db.prepare("INSERT INTO settings (key, value) VALUES ('about_cv_skills', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(categories));
    return NextResponse.json({ categories });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save skills." }, { status: 400 });
  }
}
