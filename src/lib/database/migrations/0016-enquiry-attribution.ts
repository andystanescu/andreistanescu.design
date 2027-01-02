import type { DatabaseSync } from "node:sqlite";

export function addEnquiryAttribution(db: DatabaseSync) {
  if (!db.prepare("SELECT 1 FROM pragma_table_info('submissions') WHERE name='engagement_event_key'").get()) {
    db.exec("ALTER TABLE submissions ADD COLUMN engagement_event_key TEXT");
  }
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS submissions_event ON submissions(engagement_event_key)");
}
