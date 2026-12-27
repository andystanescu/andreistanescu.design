import { randomUUID } from "node:crypto";
import { CV_DRAFT_KEY, hasMissingCvPurpose, parseCvDraft, readCvDraft } from "@/lib/cvDraft";
import { readCvPurposes } from "@/lib/cvHighlights";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  let draft;
  try {
    draft = parseCvDraft(await request.json());
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invalid CV draft." }, { status: 400 });
  }

  try {
    db.exec("BEGIN IMMEDIATE");
    const getSetting = db.prepare("SELECT value FROM settings WHERE key = ?");
    const saved = getSetting.get(CV_DRAFT_KEY) as { value: string } | undefined;
    if (draft.revision !== readCvDraft(saved?.value).revision) {
      return Response.json({ error: "This draft changed in another tab. Open the latest draft before saving again." }, { status: 409 });
    }
    const purposes = getSetting.get("cv_purposes") as { value: string } | undefined;
    if (hasMissingCvPurpose(draft, new Set(readCvPurposes(purposes?.value).map(({ id }) => id)))) {
      return Response.json({ error: "A selected purpose was removed. Review your purpose selections and save again." }, { status: 409 });
    }

    const next = { ...draft, revision: randomUUID() };
    db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(CV_DRAFT_KEY, JSON.stringify(next));
    db.exec("COMMIT");
    return Response.json({ draft: next });
  } catch {
    return Response.json({ error: "Could not save the CV draft." }, { status: 500 });
  } finally {
    if (db.isTransaction) db.exec("ROLLBACK");
  }
}
