import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readContentPerformance } from "../src/lib/contentPerformance.ts";
import { createExtensionReporting } from "../src/lib/database/migrations/0011-extension-reporting.ts";

function fixture() {
  const db = new DatabaseSync(":memory:");
  createExtensionReporting(db);
  db.exec(`CREATE TABLE engagement_sessions (session_id TEXT, actor_class TEXT, started_at TEXT, measurement_version INTEGER DEFAULT 1);
    CREATE TABLE engagement_pages (id INTEGER PRIMARY KEY, session_id TEXT, page_key TEXT, title TEXT, content_type TEXT, content_id TEXT, active_seconds INTEGER, max_depth INTEGER, engagement_level TEXT, last_seen_at TEXT);
    CREATE TABLE engagement_events (id INTEGER PRIMARY KEY, session_id TEXT, page_key TEXT, event_type TEXT, detail TEXT, value INTEGER DEFAULT 0, content_type TEXT DEFAULT 'page', created_at TEXT DEFAULT (datetime('now')));
    INSERT INTO engagement_sessions (session_id,actor_class,started_at,measurement_version) VALUES ('a','likely_human',datetime('now'),2),('b','likely_human',datetime('now'),1),('uncertain','uncertain',datetime('now'),2),('bot','verified_bot',datetime('now'),2);
    INSERT INTO engagement_pages VALUES (1,'a','/work/one','One','case_study','one',30,100,'engaged',datetime('now')),
      (2,'a','/work/two','Two','case_study','two',10,25,'deep',datetime('now')),
      (3,'b','/work/one','One','case_study','one',40,50,'visited',datetime('now')),
      (4,'uncertain','/work/one','One','case_study','one',999,100,'deep',datetime('now')),
      (5,'bot','/work/one','One','case_study','one',999,100,'deep',datetime('now')),
      (6,'a','/services/design-systems','Design systems','service','design-systems',20,50,'engaged',datetime('now'));
    INSERT INTO engagement_events (id,session_id,page_key,event_type,detail) VALUES (1,'a','/work/one','page_view',''), (2,'a','/work/two','page_view',''), (3,'a','/services/design-systems','page_view',''), (4,'a','/services/design-systems','action','evidence_open'), (5,'a','/work/one','exposure_attended','section_1'), (6,'a','/contact','action','contact_submission');
    INSERT INTO engagement_events(id,session_id,page_key,event_type,detail,value) VALUES (7,'a','/work/one','exposure_ready','v2',2);`);
  return db;
}

test("content performance uses likely-human page sessions, ranks by engagement and deduplicates type totals", () => {
  const db=fixture();
  const report=readContentPerformance(db,"30d",{audience:"likely_human"});
  const group=report.groups.find((item)=>item.group==="case_study");
  assert.equal(group.sessions,2);
  assert.equal(group.engaged,1);
  assert.equal(group.itemCount,2);
  assert.equal(group.medianAttention,30);
  assert.equal(group.items[0].pageKey,"/work/one");
  assert.equal(group.items[0].sessions,2);
  assert.equal(group.items[0].medianAttention,35);
  assert.equal(group.items[0].onward,1);
  assert.equal(group.items[0].reachedEnd,1);
  assert.equal(group.items[0].measuredSessions,1);
  assert.equal(group.items[0].exposurePercent,50);
  assert.equal(group.items[0].trackedSessions,1);
  assert.equal(group.items[0].submissionSessions,1);
  assert.equal(report.groups.find((item)=>item.group==="service").items[0].evidenceOpened,1);
  db.close();
});

test("filtered groups paginate safely and unknown groups do not alter the default", () => {
  const db=fixture();
  const selected=readContentPerformance(db,"all",{group:"case_study",page:999});
  assert.equal(selected.page,1);
  assert.equal(selected.total,2);
  assert.deepEqual(selected.groups.map((item)=>item.group),["case_study"]);
  assert.equal(readContentPerformance(db,"all",{group:"invalid"}).selectedGroup,null);
  db.close();
});

test("only earlier views assist outcomes, with direct and repeated actions counted once per session", () => {
  const db = fixture();
  db.exec(`UPDATE engagement_events SET id=11 WHERE id=2;
    INSERT INTO engagement_events (id,session_id,page_key,event_type,detail) VALUES
      (8,'a','/about','action','cv_served'), (9,'a','/about','action','cv_served'),
      (10,'a','/contact','action','contact_submission');
    INSERT INTO engagement_pages VALUES (7,'a','/about','About','about','',0,0,'visited',datetime('now'));`);
  const items = readContentPerformance(db,"all").groups.flatMap(group => group.items);
  const get = key => items.find(item => item.pageKey===key);
  assert.equal(get("/work/one").sessions,3);
  assert.equal(get("/work/one").submissionSessions,1);
  assert.equal(get("/work/two").submissionSessions,0);
  assert.equal(get("/work/one").cvSessions,1);
  assert.equal(get("/work/two").cvSessions,0);
  assert.equal(get("/about").cvDirect,1);
  assert.equal(get("/about").cvSessions,0);
  assert.equal(readContentPerformance(db,"all",{audience:"uncertain"}).groups[0].sessions,1);
  db.close();
});

test("first qualification separates earlier, triggering and later pages even when the report is filtered", t => {
  const db = fixture();
  t.after(() => db.close());
  db.exec(`UPDATE engagement_events SET id=30 WHERE id=6;
    UPDATE engagement_events SET id=25 WHERE id=3;
    INSERT INTO engagement_events (id,session_id,page_key,event_type,content_type,value,detail) VALUES
      (8,'a','/work/one','attention','case_study',60,''),
      (9,'a','/work/two','attention','case_study',30,''),
      (10,'a','/work/two','attention','case_study',30,''),
      (11,'a','/work/one','page_view','case_study',0,''),
      (12,'a','/about','action','about',0,'cv_served'),
      (26,'a','/about/cv','action','page',0,'cv_served'),
      (31,'a','/work/one','action','case_study',0,'contact_cta');`);
  const pages = readContentPerformance(db,"all").groups.flatMap(g=>g.items);
  const find = key => pages.find(item=>item.pageKey===key);
  const one = find("/work/one"), two = find("/work/two"), late = find("/services/design-systems");
  assert.deepEqual([one.intentDirect,one.intentAssisted,one.eligibleViews,one.onward],[0,1,1,1]);
  assert.deepEqual([two.intentDirect,two.intentAssisted],[1,0]);
  assert.deepEqual([late.highIntentSessions,late.intentDirect,late.intentAssisted,late.cvSessions,late.submissionSessions],[1,0,0,0,1]);
  assert.equal(readContentPerformance(db,"all",{group:"service"}).groups[0].items[0].highIntentSessions,1);
  assert.equal(readContentPerformance(db,"all",{audience:"uncertain"}).groups[0].items[0].intentAssisted,0);
});

test("contribution rate uses distinct eligible page visits, includes later visits only in the denominator", t => {
  const db=fixture();
  t.after(() => db.close());
  const session=db.prepare("INSERT INTO engagement_sessions VALUES (?,'uncertain',datetime('now'),2)");
  const page=db.prepare("INSERT INTO engagement_pages VALUES(NULL,?,'/work/one','One','case_study','one',0,0,'visited',datetime('now'))");
  const add=db.prepare("INSERT INTO engagement_events(session_id,page_key,event_type,detail) VALUES(?,?,?,?)");
  for (let i=0;i<20;i++) {
    const id="visitor"+i;
    session.run(id);
    page.run(id);
    if (i===0) add.run(id,"/about","action","cv_served");
    add.run(id,"/work/one","page_view","");
    add.run(id,"/work/one","page_view","");
    if (i<5) add.run(id,"/about","action","cv_served");
    if (i===18) assert.equal(readContentPerformance(db,"7d",{audience:"uncertain"}).groups[0].items[0].intentContributionRate,null);
  }
  const result=readContentPerformance(db,"7d",{audience:"uncertain"}).groups[0].items[0];
  assert.equal(result.eligibleViews,20);
  assert.equal(result.highIntentSessions,5);
  assert.equal(result.intentAssisted,4);
  assert.equal(result.intentContributionRate,0.2);
});

test("contact qualifies at the attention threshold and later CV responses cannot replace the first direct page", t => {
  const db=fixture();
  t.after(() => db.close());
  db.exec(`UPDATE engagement_events SET id=20 WHERE id=6;
    INSERT INTO engagement_pages VALUES (7,'a','/contact','Contact','contact','',10,0,'visited',datetime('now')),
      (8,'a','/about','About','about','',0,0,'visited',datetime('now'));
    INSERT INTO engagement_events (id,session_id,page_key,event_type,detail,value) VALUES
      (8,'a','/work/one','action','contact_cta',0),
      (9,'a','/contact','page_view','',0),
      (10,'a','/contact','attention','active_attention',10),
      (11,'a','/about','page_view','',0),
      (12,'a','/about','action','cv_served',0),
      (13,'a','/about/cv','action','cv_served',0);`);
  const pages=readContentPerformance(db,"all",{group:"general"}).groups[0].items;
  const contact=pages.find(item=>item.pageKey==="/contact");
  const about=pages.find(item=>item.pageKey==="/about");
  assert.deepEqual([contact.intentDirect,contact.contactDirect,contact.submissionSessions],[1,1,0]);
  assert.deepEqual([about.cvDirect,about.cvSessions,about.intentDirect,about.intentAssisted],[1,0,0,0]);
});
