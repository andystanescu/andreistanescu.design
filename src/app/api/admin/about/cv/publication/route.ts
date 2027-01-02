import { CV_DRAFT_KEY, readCvDraft, hasMissingCvPurpose } from "@/lib/cvDraft";
import { CV_PUBLICATION_KEY, cvLibraries, cvSetting, libraryRevision } from "@/lib/cvPublication";
import { db } from "@/lib/db";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (body?.action !== "publish" && body?.action !== "unpublish") {
    return Response.json({ error: "Choose a publication action." }, { status: 400 });
  }
  try {
    db.exec("BEGIN IMMEDIATE");
    const current = cvSetting(CV_PUBLICATION_KEY);
    if ((current ? JSON.parse(current).publishedAt : null) !== body.publishedAt) {
      return Response.json({ error: "Publication changed in another tab. Reload before continuing." }, { status: 409 });
    }
    if (body.action === "unpublish") {
      db.prepare("DELETE FROM settings WHERE key = ?").run(CV_PUBLICATION_KEY);
      db.exec("COMMIT");
      return Response.json({ publishedAt: null });
    }
    const draft = readCvDraft(cvSetting(CV_DRAFT_KEY));
    const libraries = cvLibraries();
    if (!draft.revision || draft.revision !== body.revision || libraryRevision(libraries) !== body.libraryVersion ||
        JSON.stringify(libraries.purposes) !== JSON.stringify(body.purposes)) {
      return Response.json({ error: "The CV or linked content has changed. Reload and review the latest version before publishing." }, { status: 409 });
    }
    if (hasMissingCvPurpose(draft, new Set(libraries.purposes.map(item => item.id)))) {
      return Response.json({ error: "Review removed purposes before publishing." }, { status: 409 });
    }
    const { sources } = libraries;
    for (const section of draft.sections) {
      section.entries = section.entries.filter(entry => !entry.excluded);
    }
    for (const kind of ["experience", "skills", "work"] as const) {
      const ids = new Set(draft.sections.filter(section => section.kind === kind).flatMap(section => section.entries.map(e => e.sourceId)));
      if (kind === "work" && !draft.sections.some(section => section.kind === "work")) {
        sources.work = sources.work.filter(item => sources.experience.some(role => role.id === item.experienceId));
      } else {
        sources[kind] = sources[kind].filter(source => ids.has(source.id));
      }
    }
    const hasContent = draft.sections.some(section => section.entries.some(entry =>
      entry.sourceId ? sources[section.kind as keyof typeof sources]?.some(item => item.id === entry.sourceId)
        : entry.title || entry.context || entry.details.some(detail => detail.text)));
    if (!hasContent) return Response.json({ error: "Add CV content before publishing." }, { status: 400 });
    const publishedAt = new Date().toISOString();
    db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .run(CV_PUBLICATION_KEY, JSON.stringify({ publishedAt, presentationVersion: 2, draft, ...libraries }));
    db.exec("COMMIT");
    return Response.json({ publishedAt });
  } catch {
    return Response.json({ error: "Could not update CV publication. Try again." }, { status: 500 });
  } finally {
    if (db.isTransaction) db.exec("ROLLBACK");
  }
}
