import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { cvVersion, readCvMetrics } from "../src/lib/cvMetrics.ts";

test("CV activity separates versions and actions within the selected range", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE analytics_events(id INTEGER PRIMARY KEY, content_id TEXT, event_type TEXT, content_type TEXT, created_at TEXT)");
  const add = db.prepare("INSERT INTO analytics_events VALUES(NULL, ?, ?, ?, datetime('now', ?))");
  const ux = cvVersion({ id: "ux", name: "UX" });
  for (const event of ["cv_select", "cv_preview", "cv_pdf_preview", "download"]) {
    add.run(ux, event, "cv", "-1 day");
  }
  add.run("", "download", "cv", "-10 days");
  add.run("", "download", "article", "-1 day");
  add.run("", "view", "cv", "-1 day");
  add.run(cvVersion({ id: "ux", name: "Research" }), "cv_preview", "cv", "-2 hours");
  const week = readCvMetrics(db, "7d", [{ id: "ux", name: "Design" }, { id: "dev", name: "Engineering" }]);
  assert.deepEqual(week.rows[1], { id: "ux", name: "Design", cv_select: 1, cv_preview: 2, cv_pdf_preview: 1, download: 1 });
  assert.equal(week.rows[2].cv_select, 0);
  assert.equal(week.totals.download, 1);
  assert.equal(readCvMetrics(db, "30d", []).rows[0].download, 1);
  const history = readCvMetrics(db, "all", []);
  assert.equal(history.rows[1].name, "Research");
  assert.equal(history.totals.download, 2);
  db.close();
});
