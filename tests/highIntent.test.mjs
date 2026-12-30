import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createCoreSchema } from "../src/lib/database/migrations/0001-create-core.ts";
import { filteredJourneyPage, parseJourneyFilters, readJourneyStages } from "../src/lib/journeyStages.ts";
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

test("journey stages preserve intent evidence and give the first accepted enquiry priority", t => {
  const { db, visit } = fixture(t);
  visit("browse", ["cv_preview"]);
  visit("read", []);
  visit("compare", [["/work/a",60],["/work/b",60]]);
  visit("direct", ["contact_submission", "case_unlock", "contact_submission"]);
  visit("converted", ["case_unlock","cv_served","case_unlock","contact_submission","contact_cta",["/contact",10]]);
  visit("contact", ["contact_cta",["/contact",10]]);
  visit("long", ["cv_served", ...Array(60).fill("cv_preview")]);
  db.exec("UPDATE engagement_sessions SET engagement_level='deep' WHERE session_id IN ('read','compare','converted'); UPDATE engagement_sessions SET engagement_level='explored' WHERE session_id='browse'");
  const ids = ["browse","read","compare","direct","converted","contact","long"];
  const journeys = readJourneyStages(db,"all","combined",new Date(),ids);
  assert.deepEqual(ids.map(id => journeys.get(id).stage), ["browsing","engaged","high_intent","enquiry","enquiry","high_intent","high_intent"]);
  assert.equal(journeys.get("direct").firstIntent, null);
  assert.equal(journeys.get("direct").enquiryAfterIntent, false);
  assert.equal(journeys.get("converted").firstIntent.signal, "case_unlock");
  assert.deepEqual(journeys.get("converted").signals.sort(), ["case_unlock","cv_served"]);
  assert.equal(journeys.get("contact").firstIntent.signal, "contact_considered");
  assert.equal(journeys.get("compare").firstIntent.pageKey, "/work/b");
  assert.equal(journeys.get("compare").firstIntent.signal, "work_compared");
  assert.equal(journeys.get("long").firstIntent.signal, "cv_served");
  const overview = readHighIntent(db,"all");
  assert.equal([...journeys.values()].filter(j => j.firstIntent).length, overview.highIntent);
  assert.equal([...journeys.values()].filter(j => j.enquiryAfterIntent).length, overview.convertedAfterIntent);
});

test("journey stages respect page selection, period, audience and limited tracking", t => {
  const { db, visit } = fixture(t);
  visit("legacy", ["cv_served"], "uncertain", 1);
  visit("legacy-contact", ["contact_submission"], "uncertain", 1);
  visit("other", ["cv_served"]);
  visit("bot", ["cv_served"], "likely_bot");
  visit("old", [], "uncertain", 2, "-8 days");
  visit("outside-page", [], "uncertain");
  visit("future-action", ["cv_served"], "uncertain");
  db.exec("UPDATE engagement_events SET created_at=datetime('now','+1 day') WHERE session_id='future-action'");
  const now = new Date();
  const stages = readJourneyStages(db,"7d","uncertain",now,["legacy","legacy-contact","old","bot","other","future-action"]);
  assert.equal(stages.size,3);
  assert.equal(stages.get("legacy").intentEligible,false);
  assert.equal(stages.get("legacy").firstIntent,null);
  assert.equal(stages.get("legacy-contact").stage,"enquiry");
  assert.equal(stages.get("future-action").stage,"browsing");
  assert.equal(readJourneyStages(db,"all","combined",now,[]).size,0);
});

test("first intent tracks the qualifying page visit even for events in the same second", t => {
  const { db, visit } = fixture(t);
  visit("repeat", []);
  const add = db.prepare("INSERT INTO engagement_events(event_key,session_id,page_key,event_type,content_type,detail) VALUES (?,'repeat',?,?,'case_study',?)");
  for (const path of ["/work/demo", "/", "/work/demo"]) add.run(crypto.randomUUID(),path,"page_view","");
  add.run(crypto.randomUUID(),"/work/demo","action","case_unlock");
  add.run(crypto.randomUUID(),"/work/demo","page_view","");
  const {firstIntent} = readJourneyStages(db,"all","combined",new Date(),["repeat"]).get("repeat");
  assert.equal(firstIntent.visitNumber, 2);
  assert.equal(firstIntent.pageKey,"/work/demo");
});

test("journey filters match final stage and any qualifying signal before pagination", t => {
  const { db, visit } = fixture(t);
  visit("converted", ["cv_served","case_unlock","case_unlock","contact_submission"]);
  visit("later", ["contact_submission","case_unlock"]);
  visit("read", []);
  visit("browse", []);
  visit("contact", ["contact_cta",["/contact",10]]);
  visit("work", [["/work/a",60],["/work/b",60]]);
  visit("old", ["case_unlock"], "likely_human",2,"-10 days");
  visit("bot", ["case_unlock"], "verified_bot");
  visit("legacy", ["contact_submission"], "likely_human",1);
  for (let i=0;i<12;i++) visit("unlock"+i,["case_unlock"],"uncertain");
  db.exec("UPDATE engagement_sessions SET engagement_level='deep' WHERE session_id='read'; INSERT INTO engagement_pages(session_id,page_key) SELECT session_id,'/about' FROM engagement_sessions");
  visit("no-page", ["case_unlock"]);
  const now = new Date();
  const find = (stage,signal,page=1,audience="combined") =>
    filteredJourneyPage(db,"7d",audience,now,parseJourneyFilters(stage,signal),page,10);
  assert.deepEqual(find("enquiry","case_unlock"),{total:1,ids:["converted"]});
  assert.equal(find("enquiry").total,3);
  assert.equal(find(["high_intent","enquiry"],["case_unlock","cv_served"]).total,13);
  assert.equal(find(["high_intent","enquiry"],["work_compared","contact_considered","cv_served"]).total,3);
  assert.equal(find(["engaged","browsing","engaged"]).total,2);
  assert.equal(find("high_intent","case_unlock").total,12);
  assert.equal(find(undefined,"case_unlock",1,"likely_human").total,1);
  assert.deepEqual(find("engaged").ids,["read"]);
  assert.deepEqual(find("browsing").ids,["browse"]);
  assert.deepEqual(find("browsing","cv_served").ids,[]);
  assert.deepEqual(find(undefined,"contact_considered").ids,["contact"]);
  assert.deepEqual(find(undefined,"work_compared").ids,["work"]);
  const first=find(undefined,"case_unlock"), last=find(undefined,"case_unlock",2);
  assert.equal(first.total,13);
  assert.equal(first.ids.length,10);
  assert.equal(last.ids.length,3);
  assert.equal(new Set([...first.ids,...last.ids]).size,13);
  assert.deepEqual(find(undefined,"case_unlock",999),last);
  assert.deepEqual(parseJourneyFilters("invalid","constructor"),{stages:[],signals:[]});
});
