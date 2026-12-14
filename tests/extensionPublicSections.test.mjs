import { test } from "node:test";
import assert from "node:assert/strict";
import { createExtensionRegistry } from "../src/platform/extensions/contract.ts";
import { findPublicSection, publicPageSectionKeys } from "../src/platform/extensions/publicSections.ts";

test("public sections load only when their owner is installed and enabled", async () => {
  let enabled = true;
  let loads = 0;
  const component = () => null;
  const insights = { id: "insights", contractVersion: 1, isEnabled: () => enabled, publicSections: [{ key: "latest_insights", load: async () => { loads++; return component; } }] };
  const services = { id: "services", contractVersion: 1, isEnabled: () => true };
  for (const registry of [[], [services]]) assert.equal(findPublicSection(createExtensionRegistry(registry), "latest_insights"), undefined);
  const registry = createExtensionRegistry([services, insights]);
  assert.equal(loads, 0);
  assert.equal(await findPublicSection(registry, "latest_insights").load(), component);
  assert.equal(loads, 1);
  enabled = false;
  assert.equal(findPublicSection(registry, "latest_insights"), undefined);
  assert.equal(loads, 1);
  enabled = true;
  assert.equal(await findPublicSection(registry, "latest_insights").load(), component);
  assert.equal(findPublicSection(registry, "missing"), undefined);
});

test("public section ownership rejects invalid and conflicting registrations", () => {
  const extension = (id, section) => ({ id, contractVersion: 1, isEnabled: () => true, publicSections: [section] });
  assert.throws(() => createExtensionRegistry([extension("one", { key: "bad key", load: async () => null })]), /Invalid public section/);
  assert.throws(() => createExtensionRegistry([extension("one", { key: "shared", load: async () => null }), extension("two", { key: "shared", load: async () => null })]), /Invalid public section/);
});

test("homepage and About retain saved section keys while resolving their own extension previews", () => {
  let servicesEnabled = true;
  let insightsEnabled = true;
  const load = async () => () => null;
  const services = { id: "services", contractVersion: 1, isEnabled: () => servicesEnabled, homepageSections: [{ key: "services", label: "Services" }], publicSections: [{ key: "services", load }] };
  const insights = { id: "insights", contractVersion: 1, isEnabled: () => insightsEnabled, homepageSections: [{ key: "latest_insights", label: "Latest Insights" }], aboutSections: [{ key: "latest_insights", label: "Latest Insights", publicSection: "about_latest_insights" }], publicSections: [{ key: "latest_insights", load }, { key: "about_latest_insights", load }] };
  const registry = createExtensionRegistry([services, insights]);
  assert.deepEqual(publicPageSectionKeys(registry, "homepage"), { services: "services", latest_insights: "latest_insights" });
  assert.deepEqual(publicPageSectionKeys(registry, "about"), { latest_insights: "about_latest_insights" });
  servicesEnabled = false;
  assert.deepEqual(publicPageSectionKeys(registry, "homepage"), { latest_insights: "latest_insights" });
  insightsEnabled = false;
  assert.deepEqual(publicPageSectionKeys(registry, "homepage"), {});
  assert.deepEqual(publicPageSectionKeys(registry, "about"), {});
  assert.deepEqual(publicPageSectionKeys([services], "about"), {});
  servicesEnabled = true;
  insightsEnabled = true;
  assert.deepEqual(publicPageSectionKeys(registry, "about"), { latest_insights: "about_latest_insights" });
});
