import type { DatabaseSync } from "node:sqlite";

export function addEnquiryQuality(db: DatabaseSync) {
  if (db.prepare("SELECT 1 FROM pragma_table_info('submissions') WHERE name='quality'").get()) return;
  db.exec(`ALTER TABLE submissions ADD COLUMN quality TEXT
    CHECK (quality IN ('relevant','irrelevant','qualified','converted'))`);
}
