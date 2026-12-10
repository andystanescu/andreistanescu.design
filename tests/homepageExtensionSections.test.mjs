import test from "node:test";
import assert from "node:assert/strict";
import { aboutLabels, homepageLabels, homepageSectionGroups, arrangeHomepageSections } from "../src/platform/extensions/homepageSections.ts";
import { layoutSections } from "../src/lib/layoutDraft.ts";

test("homepage extension sections preserve their saved position and visibility when disabled", () => {
  let enabled = true;
  const extension = { id: "services", contractVersion: 1, isEnabled: () => enabled, homepageSections: [{ key: "services", label: "Services", groupWith: ["approach"] }] };
  const saved = [
    { key: "hero", visible: 1, fixed: 1 },
    { key: "services", visible: 0, fixed: 0 },
    { key: "value", visible: 1, fixed: 0 },
    { key: "approach", visible: 1, fixed: 0 },
  ];
  const before = structuredClone(saved);
  const sections = () => layoutSections("homepage", saved, homepageLabels([extension]));
  assert.equal(sections().find((section) => section.key === "services").visible, false);
  enabled = false;
  assert.equal(sections().some((section) => section.key === "services"), false);
  assert.deepEqual(homepageSectionGroups([extension]), []);
  assert.equal(Object.hasOwn(homepageLabels([]), "services"), false);
  enabled = true;
  assert.deepEqual(saved, before);
  assert.equal(sections().find((section) => section.key === "services").visible, false);
  assert.deepEqual(sections().map((section) => section.key), ["hero", "services", "value", "approach"]);
  assert.deepEqual(arrangeHomepageSections(["services", "value", "approach"], homepageSectionGroups([extension])), ["services", "approach", "value"]);
});

test("Insights sections on Home and About follow registration and retain saved settings", () => {
  let enabled = true;
  const insights = { id: "insights", contractVersion: 1, isEnabled: () => enabled, homepageSections: [{ key: "latest_insights", label: "Latest Insights" }], aboutSections: [{ key: "latest_insights", label: "Latest Insights" }] };
  const saved = [{ key: "hero", visible: 1, fixed: 1 }, { key: "latest_insights", visible: 0, fixed: 0 }];
  const before = structuredClone(saved);
  for (const page of ["homepage", "about"]) {
    const labels = page === "homepage" ? homepageLabels : aboutLabels;
    assert.equal(layoutSections(page, saved, labels([insights])).find((s) => s.key === "latest_insights").visible, false);
    enabled = false;
    assert.equal(layoutSections(page, saved, labels([insights])).some((s) => s.key === "latest_insights"), false);
    assert.equal(layoutSections(page, saved, labels([])).some((s) => s.key === "latest_insights"), false);
    enabled = true;
    assert.equal(layoutSections(page, saved, labels([insights])).find((s) => s.key === "latest_insights").visible, false);
  }
  assert.deepEqual(saved, before);
});
