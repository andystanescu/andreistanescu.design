import test from "node:test";
import assert from "node:assert/strict";
import { parseCvSkills, readCvSkills } from "../src/lib/cvSkills.ts";

test("skill categories preserve individual skills and their purposes", () => {
  const input = [{ id: "cat-1", name: " Design ", skills: [{ id: "skill-1", name: " Prototyping ", purposeIds: ["product", "product", "systems"] }] }];
  const result = [{ id: "cat-1", name: "Design", skills: [{ id: "skill-1", name: "Prototyping", purposeIds: ["product", "systems"] }] }];
  assert.deepEqual(parseCvSkills(input), result);
  assert.deepEqual(readCvSkills(JSON.stringify(result)), result);
});

test("duplicate category or skill names and invalid purpose tags are rejected", () => {
  assert.throws(() => parseCvSkills([{ id: "a", name: "Design", skills: [] }, { id: "b", name: "design", skills: [] }]));
  assert.throws(() => parseCvSkills([{ id: "a", name: "Design", skills: [{ id: "s", name: "UI", purposeIds: [] }, { id: "t", name: "ui", purposeIds: [] }] }]));
  assert.throws(() => parseCvSkills([{ id: "a", name: "Design", skills: [{ id: "s", name: "UI", purposeIds: ["bad id"] }] }]));
});
