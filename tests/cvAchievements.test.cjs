const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const ts = require("typescript");

test("assignment is explicit, preserves legacy references and does not rewrite a publication", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE case_studies(id INTEGER, slug TEXT, title TEXT, company_name TEXT, cv_highlights TEXT, published INTEGER, position INTEGER);
    INSERT INTO case_studies VALUES (5,'project','Project','Studio','[{"id":"h","text":"Original","purposeIds":["ux"]}]',1,1);
  `);
  const deps = {
    "@/lib/db": { db },
    "@/lib/about": { getAllExperiencesAdmin: () => [1,2].map(id => ({ id, company_name: "Studio", job_title: "Role " + id, start_date: "2020-02-02" })) },
    "@/lib/settings": { getSettings: () => ({ author_name: "Alex" }) },
    "@/lib/cvSkills": require("../src/lib/cvSkills.ts"),
    "@/lib/cvHighlights": require("../src/lib/cvHighlights.ts"),
    "./cvHighlights": require("../src/lib/cvHighlights.ts"),
  };
  function load(name) {
    const js = ts.transpileModule(fs.readFileSync("src/lib/" + name + ".ts", "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const exports = {};
    new Function("require", "exports", js)(key => deps[key] ?? require(key), exports);
    return exports;
  }
  const api = deps["./cvAchievements"] = load("cvAchievements");
  const { cvLibraries, publishedCv, CV_PUBLICATION_KEY } = load("cvPublication");
  const publish = db.prepare("INSERT OR REPLACE INTO settings VALUES (?,?)");
  publish.run(CV_PUBLICATION_KEY, JSON.stringify({ draft: {}, ...cvLibraries() }));
  assert.equal(cvLibraries().sources.work[0].experienceId, undefined);
  const [pending] = api.achievementOptions(2).pending;
  const item = { ...pending, title: "Impact", description: "Revised" };
  api.saveAchievements("2", JSON.stringify([item]));
  assert.throws(() => api.saveAchievements("1", JSON.stringify([item])));
  assert.equal(api.achievementOptions(1).pending.length, 0);
  const { sources } = cvLibraries();
  assert.equal(sources.work.length, 1);
  assert.equal(sources.work[0].id, "study:5:h");
  assert.deepEqual(sources.work[0].purposeIds, ["ux"]);
  assert.equal(sources.work[0].experienceId, "2");
  assert.equal(publishedCv().sources.work[0].description, "Original");
  assert.equal(publishedCv().draft.legacyPresentation, true);
  publish.run(CV_PUBLICATION_KEY, JSON.stringify({ presentationVersion: 2, draft: {}, ...cvLibraries() }));
  api.saveAchievements("2", JSON.stringify([{ ...item, description: "Draft only" }]));
  assert.equal(cvLibraries().sources.work[0].description, "Draft only");
  assert.equal(publishedCv().sources.work[0].description, "Revised");
  db.close();
});
