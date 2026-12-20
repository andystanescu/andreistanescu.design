import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createTestJobStore } from "../src/platform/updates/testJobStore.ts";

function job(id) {
  return { id, status: "queued", updateSha256: "a".repeat(64), baselineSha256: "b".repeat(64), baselineVersion: "1.0.0", version: "1.0.1", createdAt: new Date().toISOString(), message: "Queued" };
}

test("only one job may run, cancellation is terminal, and the next job may start", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const jobs = createTestJobStore(db);
    assert.equal(jobs.reserve(job("one")), true);
    assert.equal(jobs.reserve(job("two")), false);
    assert.equal(jobs.transition("one", "running", "Running").status, "running");
    assert.equal(jobs.transition("one", "cancelled", "Cancelled").status, "cancelled");
    assert.equal(jobs.transition("one", "failed", "Late result"), null);
    assert.equal(jobs.get("one").status, "cancelled");
    assert.equal(jobs.reserve(job("two")), true);
  } finally { db.close(); }
});

test("restart recovery fails an interrupted job and releases the lock", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const jobs = createTestJobStore(db);
    jobs.reserve(job("one")); jobs.transition("one", "running", "Running");
    createTestJobStore(db).recoverInterrupted();
    assert.equal(jobs.get("one").status, "failed");
    assert.match(jobs.get("one").message, /restarted/);
    assert.equal(jobs.reserve(job("two")), true);
  } finally { db.close(); }
});
