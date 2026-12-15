import test from "node:test";
import assert from "node:assert/strict";
import { isNavigationStyle, navigationStyles } from "../src/lib/navigationStyle.ts";

test("all navigation styles can be saved while unknown values are rejected", () => {
  assert.ok(navigationStyles.includes("full-screen-index"));
  assert.ok(navigationStyles.includes("hanging-tab"));
  for (const style of navigationStyles) assert.equal(isNavigationStyle(style), true);
  assert.equal(isNavigationStyle("unknown"), false);
  assert.equal(isNavigationStyle(null), false);
});
