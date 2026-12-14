import { test } from "node:test";
import assert from "node:assert/strict";
import { readHeroStyle } from "../src/lib/heroStyle.ts";

test("hero style defaults and saved choices respect the personal lattice boundary", () => {
  assert.equal(readHeroStyle("", true), "lattice");
  assert.equal(readHeroStyle("", false), "centered-glow");
  assert.equal(readHeroStyle('{"heroStyle":"lattice"}', false), "centered-glow");
  for (const style of ["centered-glow", "showcase", "two-tone"]) {
    assert.equal(readHeroStyle(JSON.stringify({ heroStyle: style }), true), style);
    assert.equal(readHeroStyle(JSON.stringify({ heroStyle: style }), false), style);
  }
  assert.equal(readHeroStyle("not-json", false), "centered-glow");
  assert.equal(readHeroStyle('{"heroStyle":"unknown"}', true), "lattice");
});
