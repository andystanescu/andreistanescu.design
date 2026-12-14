import { test } from "node:test";
import assert from "node:assert/strict";
import { collectDesignSystemContributions } from "../src/platform/extensions/designSystem.ts";

test("component library includes only contributions from installed extensions", async () => {
  const extension = (id, enabled) => ({ id, contractVersion: 1, isEnabled: () => enabled, designSystem: { sources: { cards: [`${id}/card.tsx`] }, examples: async (section) => section === "cards" ? [{ section, title: id, rule: "Example", code: "code", preview: null }] : [] } });
  const services = extension("services", false);
  const insights = extension("insights", true);
  for (const [installed, expected] of [[[], []], [[services], ["services"]], [[insights], ["insights"]], [[services, insights], ["services", "insights"]]]) {
    const result = await collectDesignSystemContributions(installed, "cards");
    assert.deepEqual(result.examples.map((example) => example.title), expected);
    assert.deepEqual(result.sources, expected.map((id) => `${id}/card.tsx`));
    assert.deepEqual(await collectDesignSystemContributions(installed, "layouts"), { sources: [], examples: [] });
  }
});
