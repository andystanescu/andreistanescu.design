import test from "node:test";
import assert from "node:assert/strict";
import { composeAdminNavigation } from "../src/platform/extensions/adminNavigation.ts";

test("admin content navigation follows installed and enabled extensions", () => {
  let servicesEnabled = true;
  let insightsEnabled = true;
  const services = { id: "services", contractVersion: 1, isEnabled: () => servicesEnabled, adminNavigation: [{ group: "Content", label: "Services", href: "/admin/categories", icon: "admin-services", replaceHref: "/admin/categories" }] };
  const insights = { id: "insights", contractVersion: 1, isEnabled: () => insightsEnabled, adminNavigation: [{ group: "Content", label: "Insights", href: "/admin/insights", icon: "admin-insights" }] };
  const labels = (extensions) => composeAdminNavigation(extensions).find((group) => group.label === "Content").items.map((item) => item.label);
  assert.deepEqual(labels([services, insights]), ["Services", "Approach steps", "Testimonials", "Case studies", "Insights"]);
  servicesEnabled = false;
  assert.deepEqual(labels([services, insights]), ["Categories", "Approach steps", "Testimonials", "Case studies", "Insights"]);
  insightsEnabled = false;
  assert.deepEqual(labels([services, insights]), ["Categories", "Approach steps", "Testimonials", "Case studies"]);
  servicesEnabled = true;
  assert.deepEqual(labels([services]), ["Services", "Approach steps", "Testimonials", "Case studies"]);
  assert.deepEqual(labels([]), ["Categories", "Approach steps", "Testimonials", "Case studies"]);
});
