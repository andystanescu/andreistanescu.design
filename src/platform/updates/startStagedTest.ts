import { join } from "node:path";
import { db } from "@/lib/db";
import { readVerifiedStagedPackage } from "./staging";
import { submitTestJob, testServiceConfiguration } from "./testServiceClient";

export const UPDATE_TEST_JOB_KEY = "update_test_last_job";

export async function startStagedTest(id: string, trustedKey: string, currentVersion: string) {
  const config = testServiceConfiguration(process.env);
  if (!config) throw new Error("Automatic testing is unavailable. The update is staged and can be tested when the service is connected.");
  const dataDir = process.env.DATA_DIR?.trim() || join(process.cwd(), "data");
  const update = readVerifiedStagedPackage(db, dataDir, id, { trustedKey, currentVersion, nodeVersion: process.versions.node });
  const result = await submitTestJob(config, { ...update, version: update.manifest.version, baselineVersion: currentVersion });
  const job = { ...result, stagedId: id };
  const saved = db.prepare(`
    INSERT INTO settings (key, value)
    SELECT ?, ? WHERE EXISTS (
      SELECT 1 FROM settings WHERE key = 'update_staged_package' AND json_extract(value, '$.id') = ?
    )
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(UPDATE_TEST_JOB_KEY, JSON.stringify(job), id);
  if (!saved.changes) throw new Error("The staged package changed while the job was being submitted.");
  return job;
}
