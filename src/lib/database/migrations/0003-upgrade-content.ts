import type { DatabaseSync } from "node:sqlite";

export function upgradeCoreContent(db: DatabaseSync) {
function addColumnIfMissing(table: string, column: string, ddl: string) {
  const safeTable = table.replaceAll('"', '""');
  const columns = db.prepare(`PRAGMA table_info("${safeTable}")`).all() as {
    name: string;
  }[];
  if (!columns.some((c) => c.name === column)) {
    try {
      db.exec(`ALTER TABLE "${safeTable}" ADD COLUMN ${ddl}`);
    } catch (error) {
      // Parallel Next.js workers can pass the check before one worker adds
      // the column. In that case the migration is already complete.
      const message = error instanceof Error ? error.message : String(error);
      if (!/duplicate column name/i.test(message)) throw error;
    }
  }
}
addColumnIfMissing("submissions", "blocked", "blocked INTEGER NOT NULL DEFAULT 0");
addColumnIfMissing("pages", "nav_label", "nav_label TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("pages", "position", "position INTEGER NOT NULL DEFAULT 0");
addColumnIfMissing(
  "homepage_sections",
  "cta_primary_label",
  "cta_primary_label TEXT NOT NULL DEFAULT ''"
);
addColumnIfMissing(
  "homepage_sections",
  "cta_primary_href",
  "cta_primary_href TEXT NOT NULL DEFAULT ''"
);
addColumnIfMissing(
  "homepage_sections",
  "cta_secondary_label",
  "cta_secondary_label TEXT NOT NULL DEFAULT ''"
);
addColumnIfMissing(
  "homepage_sections",
  "cta_secondary_href",
  "cta_secondary_href TEXT NOT NULL DEFAULT ''"
);
addColumnIfMissing("homepage_sections", "visible", "visible INTEGER NOT NULL DEFAULT 1");
addColumnIfMissing("homepage_sections", "content", "content TEXT NOT NULL DEFAULT '{}'");
addColumnIfMissing("about_sections", "visible", "visible INTEGER NOT NULL DEFAULT 1");
addColumnIfMissing("about_sections", "cta_label", "cta_label TEXT NOT NULL DEFAULT ''");


}
