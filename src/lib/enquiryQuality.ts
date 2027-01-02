import type { DatabaseSync } from "node:sqlite";

export const enquiryLabels = {
  relevant: "Relevant",
  irrelevant: "Irrelevant",
  qualified: "Qualified",
  converted: "Converted",
} as const;
export type EnquiryQuality = keyof typeof enquiryLabels;

// Only the contact handler has both the new submission ID and server-generated key.
export function linkEnquiry(db: DatabaseSync, id: number, eventKey: string, sessionId: string) {
  return db.prepare(`UPDATE OR IGNORE submissions SET engagement_event_key = ?
    WHERE id = ? AND blocked = 0 AND engagement_event_key IS NULL AND EXISTS (
      SELECT 1 FROM engagement_events WHERE event_key = ? AND session_id = ?
      AND event_type = 'action' AND detail = 'contact_submission' AND page_key = '/contact'
    )`).run(eventKey, id, eventKey, sessionId).changes === 1;
}

export function classifyEnquiry(db: DatabaseSync, id: number, value: unknown) {
  if (typeof value !== "string" || (value !== "" && !Object.hasOwn(enquiryLabels, value))) return false;
  return db.prepare("UPDATE submissions SET quality = ? WHERE id = ? AND blocked = 0")
    .run(value || null, id).changes === 1;
}
