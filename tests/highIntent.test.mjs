import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCoreSchema } from "../src/lib/database/migrations/0001-create-core.ts";
import { readHighIntent } from "../src/lib/highIntent.ts";

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  createCoreSchema(db);
  const session = db.prepare("INSERT INTO engagement_sessions(session_id, actor_class, measurement_version, started_at) VALUES(?,?,?,datetime('now',?))");
  const event = db.prepare("INSERT INTO engagement_events(event_key,session_id,page_key,event_type,content_type,detail,value) VALUES(?,?,?,?,?,?,?)");
  function visit(id, actions, actor = "likely_human", version = 2, offset = "0 days") {
    session.run(id, actor, version, offset);
    for (const action of actions) {
      const [path, seconds] = Array.isArray(action) ? action : [action === "case_unlock" ? "/work/example" : "/about", 0];
      event.run(crypto.randomUUID(), id, path, seconds ? "attention" : "action",
        path.startsWith("/work/") ? "case_study" : "page", seconds ? "active_attention" : action, seconds);
    }
  }
  return { db, visit };
}

test("intent counts a session once across repeated and overlapping signals", t => {
  const { db, visit } = fixture(t);
  visit("all", ["cv_served","cv_served","contact_cta",["/contact",10],["/work/a",60],["/work/b",60],"contact_submission","contact_submission"]);
  visit("direct", ["contact_submission","cv_served","contact_cta",["/contact",20],["/work/a",60],["/work/b",60]]);
  const result = readHighIntent(db, "30d");
  assert.deepEqual([result.highIntent,result.cvServed,result.contactConsidered,result.workCompared], [1,1,1,1]);
  assert.equal(result.converted, 2);
  assert.equal(result.convertedAfterIntent, 1);
  assert.equal(result.enquiryRateAfterIntent, null);
});

test("weak actions, contact attention before a click and repeat reads of one study do not qualify", t => {
  const { db, visit } = fixture(t);
  visit("weak", ["cv_select","cv_preview","cv_pdf_preview","cv_download","cv_redirect","related_open","evidence_open"]);
  visit("short", [["/contact",20],"contact_cta",["/contact",9]]);
  visit("same", [["/work/a",60],["/work/a",60],["/work/b",59],["/insights/b",60]]);
  visit("contact", ["contact_cta",["/contact",5],["/contact",5]]);
  visit("two", [["/work/a",30],["/work/b",60],["/work/a",30]]);
  assert.equal(readHighIntent(db,"all").highIntent, 2);
});

test("shared audience, session start, coverage and rate thresholds", t => {
  const { db, visit } = fixture(t);
  visit("legacy", ["cv_served"], "likely_human", 1);
  visit("bot", ["cv_served"], "verified_bot");
  visit("old", ["cv_served"], "likely_human", 2, "-8 days");
  visit("unknown", [], "uncertain");
  for (let i=0; i<19; i++) visit(String(i), ["cv_served"]);
  const result = readHighIntent(db, "7d");
  assert.equal(result.sessions, 21);
  assert.equal(result.eligible, 20);
  assert.equal(result.highIntentRate, 19/20);
  assert.equal(readHighIntent(db,"7d","likely_human").highIntentRate, null);
  assert.equal(readHighIntent(db,"7d","uncertain").highIntent, 0);
  assert.equal(readHighIntent(db,"30d").enquiryRateAfterIntent, 0);
});

test("fresh unlocks qualify once per session and only before an enquiry", t => {
  const { db, visit } = fixture(t);
  visit("first", ["case_unlock","case_unlock","contact_submission"]);
  visit("late", ["contact_submission","case_unlock"]);
  visit("overlap", ["case_unlock","cv_served"]);
  const result = readHighIntent(db, "all");
  assert.deepEqual([result.highIntent,result.unlocked,result.cvServed,result.convertedAfterIntent], [2,2,1,1]);
});
