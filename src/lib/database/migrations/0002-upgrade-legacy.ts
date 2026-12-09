import type { DatabaseSync } from "node:sqlite";

export function upgradeLegacyCore(db: DatabaseSync) {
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
addColumnIfMissing("case_studies", "body", "body TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "body_draft", "body_draft TEXT");
addColumnIfMissing("case_studies", "body_draft_enabled", "body_draft_enabled INTEGER NOT NULL DEFAULT 0");
addColumnIfMissing("case_studies", "hero_code", "hero_code TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "hero_code_draft", "hero_code_draft TEXT");
addColumnIfMissing("analytics_events", "source", "source TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("analytics_events", "country", "country TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("analytics_events", "visitor_hash", "visitor_hash TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("analytics_events", "event_key", "event_key TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("engagement_sessions", "measurement_version", "measurement_version INTEGER NOT NULL DEFAULT 1");
addColumnIfMissing("engagement_sessions", "country", "country TEXT NOT NULL DEFAULT ''");
db.exec(`
  UPDATE analytics_events SET event_key = lower(hex(randomblob(16))) WHERE event_key = '';
  CREATE UNIQUE INDEX IF NOT EXISTS analytics_events_event_key ON analytics_events(event_key);
`);
addColumnIfMissing("case_studies", "category", "category TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "year", "year TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "company_name", "company_name TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "project_role", "project_role TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "contribution", "contribution TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "timeline", "timeline TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "scope", "scope TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "team", "team TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "outcome_eyebrow", "outcome_eyebrow TEXT NOT NULL DEFAULT 'OUTCOMES'");
addColumnIfMissing("case_studies", "outcome_title", "outcome_title TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "overview", "overview TEXT NOT NULL DEFAULT '{}'");
addColumnIfMissing("case_studies", "cv_highlights", "cv_highlights TEXT NOT NULL DEFAULT '[]'");
addColumnIfMissing("case_studies", "metrics", "metrics TEXT NOT NULL DEFAULT '[]'");
addColumnIfMissing("case_studies", "assessment", "assessment TEXT NOT NULL DEFAULT '{}'");
addColumnIfMissing("case_studies", "password_required", "password_required INTEGER NOT NULL DEFAULT 0");
addColumnIfMissing("case_studies", "password_hashes", "password_hashes TEXT NOT NULL DEFAULT '[]'");
addColumnIfMissing("case_studies", "author", "author TEXT NOT NULL DEFAULT 'Andrei Stanescu'");
addColumnIfMissing("case_studies", "published_at", "published_at TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "meta_title", "meta_title TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "meta_description", "meta_description TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "meta_keywords", "meta_keywords TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "canonical_url", "canonical_url TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "og_image", "og_image TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("case_studies", "no_index", "no_index INTEGER NOT NULL DEFAULT 0");
addColumnIfMissing("case_studies", "in_progress", "in_progress INTEGER NOT NULL DEFAULT 0");
addColumnIfMissing(
  "case_studies",
  "cover_image",
  "cover_image TEXT NOT NULL DEFAULT ''"
);
addColumnIfMissing(
  "case_studies",
  "thumbnail_image",
  "thumbnail_image TEXT NOT NULL DEFAULT ''"
);
addColumnIfMissing(
  "pages",
  "show_in_nav",
  "show_in_nav INTEGER NOT NULL DEFAULT 0"
);
addColumnIfMissing("pages", "visible", "visible INTEGER NOT NULL DEFAULT 1");
addColumnIfMissing("pages", "meta_title", "meta_title TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("pages", "meta_description", "meta_description TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("pages", "meta_keywords", "meta_keywords TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("pages", "canonical_url", "canonical_url TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("pages", "og_image", "og_image TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("pages", "no_index", "no_index INTEGER NOT NULL DEFAULT 0");

}

