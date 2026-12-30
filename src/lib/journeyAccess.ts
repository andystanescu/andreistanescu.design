import { randomUUID } from "crypto";
import type { DatabaseSync } from "node:sqlite";
import { accessReference, caseStudyAccessCookieName, passwordEntries, rememberedReference } from "@/lib/caseStudyAccess";

export function recordRememberedAccess(db: DatabaseSync, sessionId: string, cookies: { name: string; value: string }[]) {
  const prefix = "conscept_case_access_";
  for (const { name, value } of cookies) {
    if (!name.startsWith(prefix) || !value.includes(".")) continue;
    const slug = Buffer.from(name.slice(prefix.length), "base64url").toString();
    if (!slug || name !== caseStudyAccessCookieName(slug)) continue;
    const study = db.prepare("SELECT password_hashes FROM case_studies WHERE slug=? AND published=1 AND password_required=1")
      .get(slug) as { password_hashes: string } | undefined;
    if (!study) continue;
    const reference = rememberedReference(value, slug, passwordEntries(study.password_hashes).map(entry => entry.hash));
    if (!reference) continue;

    // Context only. Never create a page visit or an action for a remembered grant.
    const path = "/work/" + slug;
    db.prepare(`INSERT INTO engagement_events(event_key,session_id,page_key,event_type,content_type,content_id)
      SELECT ?,?,?,'remembered_access','case_study',?
      WHERE EXISTS (SELECT 1 FROM engagement_events WHERE session_id=? AND event_type='page_view')
        AND NOT EXISTS (SELECT 1 FROM engagement_events WHERE session_id=? AND page_key=? AND content_id=?
          AND (event_type='remembered_access' OR (event_type='action' AND detail='case_unlock')))`)
      .run(randomUUID(), sessionId, path, reference, sessionId, sessionId, path, reference);
  }
}

export function readJourneyAccess(db: DatabaseSync, sessionId: string) {
  const rows = db.prepare(`SELECT page_key, content_id, MAX(event_type='action') AS unlocked
    FROM engagement_events WHERE session_id=? AND content_type='case_study'
      AND ((event_type='action' AND detail='case_unlock') OR event_type='remembered_access')
    GROUP BY page_key,content_id ORDER BY unlocked DESC, MIN(id)`).all(sessionId) as
      { page_key: string; content_id: string; unlocked: number }[];
  return rows.map(row => {
    const slug = row.page_key.slice("/work/".length);
    const study = db.prepare("SELECT title,password_hashes FROM case_studies WHERE slug=?")
      .get(slug) as { title: string; password_hashes: string } | undefined;
    const entry = study && passwordEntries(study.password_hashes).find(item => accessReference(slug, item.hash) === row.content_id);
    return { title: study?.title || "Case study", label: entry?.name || "Removed password", unlocked: Boolean(row.unlocked) };
  });
}
