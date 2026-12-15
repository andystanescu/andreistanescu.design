import test from "node:test";
import assert from "node:assert/strict";
import { parseContactContent } from "../src/lib/contactContent.ts";

test("contact content safely preserves editable sections and handles invalid data", () => {
  const value = { role: "Designer", steps: [{ title: "Reply", body: "A response" }], faq: [{ title: "Question?", body: "Answer" }] };
  const parsed = parseContactContent(JSON.stringify(value));
  assert.equal(parsed.role, "Designer");
  assert.deepEqual(parsed.steps, value.steps);
  assert.deepEqual(parsed.faq, value.faq);
  assert.deepEqual(parseContactContent("invalid").steps, []);
  assert.equal(parsed.testimonialsVisible, true);
  const hidden = parseContactContent(JSON.stringify({ testimonialsVisible: false, stepsVisible: false, faqVisible: false }));
  assert.equal(hidden.testimonialsVisible, false);
  assert.equal(hidden.stepsVisible, false);
  assert.equal(hidden.faqVisible, false);
});

test("contact section order preserves old pages and repairs incomplete or invalid orders", () => {
  assert.deepEqual(parseContactContent("{}").sectionOrder, ["testimonials", "steps", "faq"]);
  assert.deepEqual(parseContactContent(JSON.stringify({ sectionOrder: ["faq", "faq", "unknown", "testimonials"] })).sectionOrder, ["faq", "testimonials", "steps"]);
});
