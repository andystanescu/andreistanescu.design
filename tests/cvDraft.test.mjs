import assert from "node:assert/strict";
import { test } from "node:test";
import { achievementsByRole, cvHighlightsForPreview, hasMissingCvPurpose, parseCvDraft, personaliseCv, populateCvSections, prepareCvDraft, readCvDraft, visibleCvSections } from "../src/lib/cvDraft.ts";

test("web and PDF skip empty sections, headings alone, unavailable and excluded entries", () => {
  const draft = prepareCvDraft();
  const sources = { experience: [], skills: [], work: [] };
  draft.sections.find(s => s.kind === "education").entries.push({ title: "  ", context: "", details: [] });
  draft.sections.find(s => s.kind === "skills").entries.push({ title: "", context: "Category", details: [] });
  draft.sections.find(s => s.kind === "work").entries.push({ sourceId: "missing" });
  draft.sections.find(s => s.kind === "experience").entries.push({ title: "Role", excluded: true });
  assert.deepEqual(visibleCvSections(draft, sources, ""), []);
  draft.sections.find(s => s.kind === "about").entries[0].details[0].text = "Summary";
  assert.deepEqual(visibleCvSections(draft, sources, "Designer").map(s => s.kind), ["profile", "about"]);
});

test("purpose matching precedes limits, respects exclusions and keeps every role and skill", () => {
  const sources = {
    work: ["other", "excluded", "first", "second"].map(id => ({
      id, context: id === "excluded" ? "Unrelated" : " Example LTD ", purposeIds: id === "other" ? [] : ["ux"],
    })),
    skills: [{ id: "general" }, { id: "target", purposeIds: ["ux", "systems"] }],
    experience: [{ id: "new", context: "Unrelated" }, { id: "related", context: "Example Ltd" }, { id: "direct", context: "Studio" }],
  };
  const cv = prepareCvDraft();
  cv.sections = populateCvSections(cv.sections, sources);
  const section = (draft, kind) => draft.sections.find(item => item.kind === kind);
  const ids = (draft, kind) => section(draft, kind).entries.map(entry => entry.sourceId ?? entry.id);
  const work = section(cv, "work");
  work.highlightLimit = 1;
  work.entries[1].excluded = true;
  section(cv, "skills").entries.push({ id: "manual", title: "Research", details: [{ text: "", purposeIds: ["ux"] }] });
  section(cv, "experience").entries[2].details = [
    { text: "Shared", purposeIds: null }, { text: "Other", purposeIds: [] }, { text: "Specific", purposeIds: ["ux"] },
  ];
  const original = structuredClone(cv);
  const result = personaliseCv(cv, sources, "ux");
  assert.deepEqual(cvHighlightsForPreview(section(result, "work"), sources).map(e => e.sourceId), ["first"]);
  assert.deepEqual(section(result, "skills"), section(original, "skills"));
  assert.deepEqual(section(result, "experience"), section(original, "experience"));
  const unmatched = personaliseCv(cv, sources, "none");
  assert.deepEqual(ids(unmatched, "work"), []);
  assert.deepEqual(ids(unmatched, "experience"), ids(original, "experience"));
  assert.deepEqual(ids(unmatched, "skills"), ids(original, "skills"));
  assert.deepEqual(personaliseCv(cv, sources, ""), original);
  assert.deepEqual(cv, original);
});

test("highlight priority and limit survive saving and skip excluded or unavailable entries", () => {
  const sources = { skills: [], experience: [], work: ["a", "b", "c", "d"].map(id => ({ id })) };
  const cv = prepareCvDraft();
  const section = populateCvSections(cv.sections, sources).find(s => s.kind === "work");
  section.entries.reverse();
  section.entries[1].excluded = true;
  sources.work.pop();
  const selected = limit => {
    const saved = parseCvDraft({ ...cv, sections: [{ ...section, highlightLimit: limit }] });
    return cvHighlightsForPreview(populateCvSections(saved.sections, sources)[0], sources).map(e => e.sourceId);
  };
  assert.deepEqual(selected(undefined), ["b", "a"]);
  assert.deepEqual(selected(1), ["b"]);
  assert.deepEqual(selected(10), ["b", "a"]);
  for (const limit of [-1, 0, 1.5, "3"]) assert.throws(() => selected(limit), /highlight limit/);
});

test("linked CV entries populate once and exclusions survive source changes and reload", () => {
  const cv = prepareCvDraft();
  const sources = {
    experience: [{ id: "1", title: "Designer" }],
    skills: Array.from({ length: 101 }, (_, i) => ({ id: String(i), title: "Skill " + i })),
    work: [{ id: "study:2:h", legacyId: "project:h", title: "Project" }],
  };
  const work = cv.sections.find(s => s.kind === "work");
  work.entries.push({ id: "prev", sourceId: "project:h", title: "", context: "", details: [] });
  const skills = cv.sections.find(s => s.kind === "skills");
  skills.entries.push({ id: "manual", title: "Research", context: "", details: [] });
  cv.sections = populateCvSections(cv.sections, sources);
  assert.equal(cv.sections.find(s => s.kind === "skills").entries.length, 102);
  assert.equal(cv.sections.find(s => s.kind === "work").entries[0].sourceId, "study:2:h");
  const linked = cv.sections.flatMap(s => s.entries.filter(e => e.sourceId));
  assert.equal(linked.length, 103);
  linked.forEach(e => { e.excluded = true; });
  cv.sections.find(s => s.kind === "experience").entries[0].details.push({ id: "note", text: "Retain", purposeIds: ["design"] });
  const saved = parseCvDraft(cv);
  assert.deepEqual(populateCvSections(saved.sections, { ...sources, work: [] }), saved.sections);
  sources.work[0].legacyId = "renamed:h";
  sources.experience.push({ id: "2", title: "Lead" });
  const next = populateCvSections(saved.sections, sources);
  assert.equal(next.flatMap(s => s.entries.filter(e => e.excluded)).length, 103);
  const roles = next.find(s => s.kind === "experience").entries;
  assert.equal(roles[0].details[0].text, "Retain");
  assert.equal(roles[1].sourceId, "2");
  assert.ok(!roles[1].excluded);
  assert.equal(next.find(s => s.kind === "skills").entries[0].title, "Research");
  assert.deepEqual(populateCvSections(next, sources), next);
});

test("new CVs include seven editable sections and retain profile overrides", () => {
  const value = prepareCvDraft();
  assert.deepEqual(value.sections.map(s => s.title), ["Profile", "About", "Highlights", "Experience", "Skills", "Education", "Certifications"]);
  value.sections[0].name = "Example";
  value.sections[0].contact = { Email: "name@example.com", Phone: "123", Portfolio: "example.com", Location: "UK" };
  value.sections[0].entries[0].context = "Contact";
  value.sections.splice(1, 1);
  assert.deepEqual(prepareCvDraft(JSON.stringify(value)), value);
  value.sections[0].contact.Email = "a".repeat(241);
  assert.throws(() => parseCvDraft(value), /too long/);
});

test("legacy profile summaries move to About once and keep their purpose selections", () => {
  const value = draft();
  value.sections[0].title = "Profile";
  value.sections[1].title = "Selected work";
  const migrated = prepareCvDraft(JSON.stringify(value));
  assert.deepEqual(migrated.sections.map(s => s.kind), ["profile", "about", "work"]);
  assert.deepEqual(migrated.sections[0].entries[0].details, []);
  assert.deepEqual(migrated.sections[1].entries[0].details[1].purposeIds, ["systems"]);
  assert.deepEqual(prepareCvDraft(JSON.stringify(migrated)), migrated);
});

function draft() {
  return {
    revision: "revision-1",
    sections: [
      { id: "work", title: " Experience ", entries: [{
        id: "role", title: "Designer", context: "Example company",
        details: [
          { id: "shared", text: "General experience", purposeIds: null },
          { id: "targeted", text: "Designed a component library", purposeIds: ["systems", "systems"] },
          { id: "neutral", text: "Other work", purposeIds: [] },
        ],
      }] },
      { id: "profile", title: "Profile", entries: [] },
    ],
  };
}

test("CV drafts preserve section order and distinguish all, selected, and no emphasis", () => {
  const parsed = readCvDraft(JSON.stringify(draft()));
  assert.deepEqual(parsed.sections.map(({ title }) => title), ["Experience", "Profile"]);
  assert.deepEqual(parsed.sections[0].entries[0].details.map(({ purposeIds }) => purposeIds), [null, ["systems"], []]);
  assert.equal(hasMissingCvPurpose(parsed, new Set(["systems", "new-purpose"])), false);
  assert.equal(hasMissingCvPurpose(parsed, new Set(["new-purpose"])), false);
  parsed.sections[0].kind = "about";
  assert.equal(hasMissingCvPurpose(parsed, new Set(["new-purpose"])), true);
  assert.deepEqual(readCvDraft(), { revision: "", sections: [] });
});

test("CV drafts reject duplicate rows and malformed purpose selections", () => {
  const value = draft();
  assert.throws(() => parseCvDraft({ ...value, sections: [value.sections[0], value.sections[0]] }), /duplicate/);
  value.sections[0].entries[0].details[0].purposeIds = ["not a purpose id"];
  assert.throws(() => parseCvDraft(value), /purpose selection/);
});

test("only About and Highlights change by purpose, with current and recent roles first", () => {
  const sources = { skills: [], work: [], experience: [
    { id: "early", dates: "Jan 2005 – Dec 2010" },
    { id: "recent", startDate: "2015-09", endDate: "2024-03" },
    { id: "current", dates: "Jul 2023 – Present" },
    { id: "other", dates: "Feb 2011 – Dec 2014" },
  ] };
  const draft = prepareCvDraft();
  draft.sections = populateCvSections(draft.sections, sources);
  const section = (cv, kind) => cv.sections.find(item => item.kind === kind);
  section(draft, "about").entries[0].details = [
    { text: "General", purposeIds: null }, { text: "Targeted", purposeIds: ["ux"] },
  ];
  const standard = personaliseCv(draft, sources, "");
  const tailored = personaliseCv(draft, sources, "ux");
  assert.deepEqual(section(standard, "experience").entries.map(e => e.sourceId), ["current", "recent", "other", "early"]);
  for (const item of standard.sections.filter(s => !["about", "work"].includes(s.kind))) {
    assert.deepEqual(section(tailored, item.kind), item);
  }
  assert.equal(section(tailored, "about").entries[0].details[0].text, "Targeted");
  assert.equal(section(standard, "about").entries[0].details[0].text, "General");
});

test("purpose order precedes the limit, with unfeatured achievements under the role and exclusions respected", () => {
  const sources = { skills: [], experience: [{ id: "role", title: "Lead" }],
    work: ["a","b","c","excluded"].map(id => ({ id, title: id, experienceId: "role" })) };
  const draft = prepareCvDraft();
  draft.sections = populateCvSections(draft.sections, sources);
  const section = (cv, kind) => cv.sections.find(s => s.kind === kind);
  const work = section(draft, "work");
  work.highlightLimit = 2;
  work.entries[3].excluded = true;
  section(draft, "profile").entries[0].title = "Designer";
  section(draft, "about").entries[0].details[0].text = "Standard";
  const original = structuredClone(draft);
  for (const [purpose, expected, other] of [
    [{ id: "x", achievementIds: ["excluded","c","a","b"], professionalTitle: "Lead", about: "Custom" }, ["c","a"], "b"],
    [{ id: "y", achievementIds: ["b","c"] }, ["b","c"], "a"],
    [{ id: "" }, ["a","b"], "c"],
  ]) {
    const result = personaliseCv(draft, sources, purpose.id, purpose);
    assert.deepEqual(cvHighlightsForPreview(section(result, "work"), sources).map(e => e.sourceId), expected);
    assert.deepEqual(achievementsByRole(result, sources).get("role").map(a => a.id), [other]);
    assert.equal(section(result, "profile").entries[0].title, purpose.professionalTitle ?? "Designer");
    assert.equal(section(result, "about").entries[0].details[0].text, purpose.about ?? "Standard");
  }
  assert.deepEqual(draft, original);
});
