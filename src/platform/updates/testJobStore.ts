import type { DatabaseSync } from "node:sqlite";

export type StoredJob = { id: string; status: "queued" | "running" | "passed" | "failed" | "cancelled"; updateSha256: string; baselineSha256: string; baselineVersion: string; version: string; createdAt: string; message: string };

/** Durable, single-active-job state. This does not create or isolate a runner. */
export function createTestJobStore(db: DatabaseSync) {
  db.exec("CREATE TABLE IF NOT EXISTS update_test_jobs (id TEXT PRIMARY KEY, update_hash TEXT NOT NULL, baseline_hash TEXT NOT NULL, result TEXT NOT NULL)");
  db.exec("CREATE TABLE IF NOT EXISTS update_test_active_job (singleton INTEGER PRIMARY KEY CHECK (singleton = 1), job_id TEXT NOT NULL)");
  function transaction<T>(fn: () => T): T {
    db.exec("BEGIN IMMEDIATE");
    try { const result = fn(); db.exec("COMMIT"); return result; }
    catch (error) { db.exec("ROLLBACK"); throw error; }
  }
  function get(id: string): StoredJob | null {
    const row = db.prepare("SELECT result FROM update_test_jobs WHERE id = ?").get(id) as { result: string } | undefined;
    return row ? JSON.parse(row.result) as StoredJob : null;
  }
  function save(job: StoredJob) { db.prepare("UPDATE update_test_jobs SET result = ? WHERE id = ?").run(JSON.stringify(job), job.id); }
  function reserve(job: StoredJob): boolean {
    return transaction(() => {
      if (db.prepare("SELECT 1 FROM update_test_active_job WHERE singleton = 1").get()) return false;
      db.prepare("INSERT INTO update_test_jobs (id, update_hash, baseline_hash, result) VALUES (?, ?, ?, ?)").run(job.id, job.updateSha256, job.baselineSha256, JSON.stringify(job));
      db.prepare("INSERT INTO update_test_active_job (singleton, job_id) VALUES (1, ?)").run(job.id);
      return true;
    });
  }
  function transition(id: string, status: Exclude<StoredJob["status"], "queued">, message: string): StoredJob | null {
    return transaction(() => {
      const job = get(id);
      if (!job || (job.status !== "queued" && job.status !== "running")) return null;
      if (status === "running" && job.status !== "queued") return null;
      if (status === "passed" && job.status !== "running") return null;
      const updated = { ...job, status, message };
      save(updated);
      if (status !== "running") db.prepare("DELETE FROM update_test_active_job WHERE job_id = ?").run(id);
      return updated;
    });
  }
  function recoverInterrupted(): void {
    transaction(() => {
      const active = db.prepare("SELECT job_id FROM update_test_active_job WHERE singleton = 1").get() as { job_id: string } | undefined;
      if (!active) return;
      const job = get(active.job_id);
      if (job && (job.status === "queued" || job.status === "running")) save({ ...job, status: "failed", message: "The test service restarted before the test finished. No successful result was recorded." });
      db.prepare("DELETE FROM update_test_active_job WHERE singleton = 1").run();
    });
  }
  return { get, reserve, transition, recoverInterrupted };
}
