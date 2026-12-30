import type { DatabaseSync } from "node:sqlite";
import type { OpportunityInventory } from "../../../platform/extensions/contract";

export function createContentAvailability(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS content_availability (
    owner TEXT NOT NULL, item_id INTEGER NOT NULL, observed_since TEXT NOT NULL,
    PRIMARY KEY(owner,item_id)
  )`);
}

export const caseInventory: OpportunityInventory = {
  contentType: "case_study",
  table: "case_studies",
  accessColumns: ["password_required", "in_progress"],
  pages(db) {
    const rows = db.prepare(`SELECT id, '/work/' || slug AS path, title, password_required
      FROM case_studies WHERE published=1 AND in_progress=0`).all() as
      Array<{id: number; path: string; title: string; password_required: number}>;
    return rows.map(({password_required, ...row}) => ({ ...row, protected: Boolean(password_required) }));
  },
};

// Observe availability prospectively. Editorial dates can be backdated.
export function observeAvailability(db: DatabaseSync, { table, accessColumns }: OpportunityInventory) {
  const columns = ["slug", "published", ...accessColumns];
  if (![table, ...columns].every(name => /^[a-z][a-z0-9_]*$/.test(name))) throw new Error("Invalid inventory identifier");
  const changed = columns.map(column => `OLD.${column} IS NOT NEW.${column}`).join(" OR ");
  const record = `INSERT INTO content_availability VALUES ('${table}', NEW.id, datetime('now'))
    ON CONFLICT(owner,item_id) DO UPDATE SET observed_since=excluded.observed_since;`;
  db.exec(`
    INSERT OR IGNORE INTO content_availability SELECT '${table}',id,datetime('now') FROM ${table};
    CREATE TRIGGER IF NOT EXISTS observe_${table}_insert AFTER INSERT ON ${table} BEGIN ${record} END;
    CREATE TRIGGER IF NOT EXISTS observe_${table}_update AFTER UPDATE OF ${columns.join(",")} ON ${table}
      WHEN ${changed} BEGIN ${record} END;
    CREATE TRIGGER IF NOT EXISTS observe_${table}_delete AFTER DELETE ON ${table} BEGIN
      DELETE FROM content_availability WHERE owner='${table}' AND item_id=OLD.id;
    END;
  `);
}
