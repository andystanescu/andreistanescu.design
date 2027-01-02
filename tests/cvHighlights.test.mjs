import test from "node:test";
import assert from "node:assert/strict";
import { parseAchievements, parseCvHighlights, parseCvPurposes, readCvHighlights } from "../src/lib/cvHighlights.ts";

test("CV highlights retain purpose assignments and ignore legacy inclusion switches", () => {
  const purposes = parseCvPurposes([{ id: "design", name: " Design systems " }, { id: "product", name: "Product" }]);
  assert.deepEqual(purposes.map((purpose) => purpose.name), ["Design systems", "Product"]);
  const saved = parseCvHighlights([{ id: "highlight-1", text: " Shared foundations ", purposeIds: ["design", "product", "design"], publicCv: false }]);
  assert.deepEqual(readCvHighlights(JSON.stringify(saved)), [{ id: "highlight-1", text: "Shared foundations", purposeIds: ["design", "product"] }]);
  assert.equal(readCvHighlights(JSON.stringify([{ id: "old", text: "Earlier highlight", purposeIds: ["design"], publicCv: false }]))[0].text, "Earlier highlight");
});

test("invalid purpose and highlight data is rejected", () => {
  assert.throws(() => parseCvPurposes([{ id: "a", name: "Design" }, { id: "b", name: "design" }]));
  assert.throws(() => parseCvHighlights([{ id: "a", text: "Work", purposeIds: ["invalid id!"], publicCv: true }]));
  assert.throws(() => parseCvHighlights([{ id: "a", text: "Work", purposeIds: "design" }]));
});

test("achievement identities survive edits and purpose lists preserve ranked references only", () => {
  const achievement = { id: "study:7:h", title: "Speed", description: "Reduced lead time", caseStudyId: 7 };
  assert.deepEqual(parseAchievements([achievement]), [achievement]);
  assert.throws(() => parseAchievements([achievement, achievement]));
  assert.throws(() => parseAchievements([{ ...achievement, caseStudyId: -1 }]));
  const purpose = { id: "a", name: "Design", achievementIds: ["study:7:h", "abc"], professionalTitle: "Designer" };
  assert.deepEqual(parseCvPurposes([{ ...purpose, about: " ", title: "extra" }]), [purpose]);
  assert.throws(() => parseCvPurposes([{ ...purpose, achievementIds: ["abc","abc"] }]));
});

test("achievements require a description but preserve optional supporting references and old titles", () => {
  const entry = { id: "a", description: "Improved completion", caseStudyId: 3 };
  assert.deepEqual(parseAchievements([entry]), [entry]);
  assert.deepEqual(parseAchievements([{ ...entry, title: "" }]), [entry]);
  assert.throws(() => parseAchievements([{ ...entry, description: " " }]));
});
