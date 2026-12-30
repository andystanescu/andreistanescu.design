import test from "node:test";
import assert from "node:assert/strict";
import { getSessionId } from "../src/lib/tabSession.ts";

test("tab activity extends the session and 30 idle minutes start a new one without storage", () => {
  const minute = 60_000;
  const first = getSessionId(100);
  assert.equal(getSessionId(100 + 29 * minute), first);
  assert.equal(getSessionId(100 + 58 * minute), first);
  assert.notEqual(getSessionId(100 + 88 * minute), first);
});
