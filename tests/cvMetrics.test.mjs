import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { cvVersion, readCvMetrics } from "../src/lib/cvMetrics.ts";

test("CV activity separates versions and actions within the selected range", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE analytics_events(id INTEGER PRIMARY KEY, content_id TEXT, event_type TEXT, content_type TEXT, created_at TEXT, event_key TEXT); CREATE TABLE engagement_events(event_key TEXT,session_id TEXT,event_type TEXT); CREATE TABLE engagement_sessions(session_id TEXT,actor_class TEXT,started_at TEXT)");
  const add = db.prepare("INSERT INTO analytics_events VALUES(NULL, ?, ?, ?, datetime('now', ?),NULL)");
  const ux = cvVersion({ id: "ux", name: "UX" });
  for (const event of ["cv_select", "cv_preview", "cv_pdf_preview", "download"]) {
    add.run(ux, event, "cv", "-1 day");
  }
  add.run("", "download", "cv", "-10 days");
  add.run("", "download", "article", "-1 day");
  add.run("", "view", "cv", "-1 day");
  add.run(cvVersion({ id: "ux", name: "Research" }), "cv_preview", "cv", "-2 hours");
  db.exec(`UPDATE analytics_events SET event_key=id;
    INSERT INTO engagement_sessions SELECT event_key,'likely_human',created_at FROM analytics_events;
    INSERT INTO engagement_events SELECT event_key,event_key,'action' FROM analytics_events;
    UPDATE engagement_sessions SET actor_class='uncertain' WHERE session_id='1';
    INSERT INTO analytics_events VALUES(NULL,'','download','cv',datetime('now'),'legacy');
    INSERT INTO engagement_sessions VALUES('bot','likely_bot',datetime('now'));
    INSERT INTO engagement_events VALUES('bot','bot','action');
    INSERT INTO analytics_events VALUES(NULL,'','download','cv',datetime('now'),'bot');`);
  assert.equal(readCvMetrics(db, "7d", [], "likely_human").totals.cv_select, 0);
  assert.equal(readCvMetrics(db, "7d", [], "uncertain").totals.cv_select, 1);
  assert.equal(readCvMetrics(db, "7d", []).unlinked, 1);
  const week = readCvMetrics(db, "7d", [{ id: "ux", name: "Design" }, { id: "dev", name: "Engineering" }]);
  assert.deepEqual(week.rows[1], { id: "ux", name: "Design", cv_select: 1, cv_preview: 2, cv_pdf_preview: 1, download: 1, cv_redirect: 0 });
  assert.equal(week.rows[2].cv_select, 0);
  assert.equal(week.totals.download, 1);
  assert.equal(readCvMetrics(db, "30d", []).rows[0].download, 1);
  const history = readCvMetrics(db, "all", []);
  assert.equal(history.rows[1].name, "Research");
  assert.equal(history.totals.download, 2);
  db.close();
});
