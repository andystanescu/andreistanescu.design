import { saveAchievements } from "@/lib/cvAchievements";
import { relativeRedirect } from "@/lib/relativeRedirect";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = db.prepare("DELETE FROM about_experiences WHERE id = ?").run(id);
    if (result.changes) saveAchievements(String(Number(id)), "[]");
    db.exec("COMMIT");
  } finally {
    if (db.isTransaction) db.exec("ROLLBACK");
  }
  return relativeRedirect("/admin/about-experiences");
}
