import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createUpdatePackage } from "../scripts/create-update-package.mjs";
import { validateUpdatePackage } from "../src/platform/updates/validateUpdatePackage.ts";
import { planCandidateUpdate } from "../src/platform/updates/candidatePlan.ts";

const baseline = { format: 1, coreVersion: "1.0.0", artifactSha256: "a".repeat(64), extensions: ["insights"] };
const file = (path) => ({ path, size: 1, sha256: "b".repeat(64) });
const manifest = (files) => ({ version: "1.1.0", minimumCore: "1.0.0", minimumNode: "22.13.0", files });

test("a signed fixture maps Core, installed extension and ordered migrations to a candidate plan", async () => {
  const dir = await mkdtemp(join(tmpdir(), "conscept-plan-"));
  try {
    for (const name of ["app/src", "extensions/insights", "migrations/core", "migrations/extensions/insights"]) await mkdir(join(dir, ...name.split("/")), { recursive: true });
    for (const [name, content] of [["app/src/main.ts", "export const fixture = 1;"], ["extensions/insights/index.ts", "export const fixture = 2;"], ["migrations/core/0002-new.sql", "SELECT 1;"], ["migrations/core/0001-first.sql", "SELECT 1;"], ["migrations/extensions/insights/0001-first.sql", "SELECT 1;"]]) await writeFile(join(dir, ...name.split("/")), content);
    const keys = generateKeyPairSync("ed25519");
    const { archive } = await createUpdatePackage({ inputDir: dir, privateKey: keys.privateKey.export({ type: "pkcs8", format: "pem" }), packageUrl: "https://example.com/update.zip", metadata: { format: 1, version: "1.1.0", minimumNode: "22.13.0", minimumCore: "1.0.0", notes: [] } });
    const verified = validateUpdatePackage(archive, { trustedKey: keys.publicKey.export({ type: "spki", format: "pem" }), currentVersion: baseline.coreVersion, nodeVersion: "22.13.0" });
    const plan = planCandidateUpdate(verified, baseline);
    assert.ok(plan.files.some((entry) => entry.target === "site/src/main.ts"));
    assert.ok(plan.files.some((entry) => entry.target === "site/src/modules/insights/index.ts"));
    assert.deepEqual(plan.migrations.map(({ owner, number }) => `${owner}:${number}`), ["core:1", "core:2", "insights:1"]);
    assert.equal(plan.baseline.artifactSha256, baseline.artifactSha256);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("rejects unsafe, absent, ambiguous or incompatible candidate inputs", () => {
  assert.throws(() => planCandidateUpdate(manifest([file("payload/app/src/Modules/insights/file.ts")]), baseline), /Core update path/);
  assert.throws(() => planCandidateUpdate(manifest([file("payload/extensions/services/index.ts")]), baseline), /absent/);
  assert.throws(() => planCandidateUpdate(manifest([file("payload/migrations/core/0001-one.sql"), file("payload/migrations/core/0001-two.sql")]), baseline), /migration number/);
  assert.throws(() => planCandidateUpdate(manifest([file("payload/app/src/a"), file("payload/app/src/a/b")]), baseline), /conflicting/);
  assert.throws(() => planCandidateUpdate(manifest([file("payload/app/../../data/secret")]), baseline), /Unsafe/);
  assert.throws(() => planCandidateUpdate(manifest([file("payload/migrations/core/0000-no.sql")]), baseline), /filename/);
  assert.throws(() => planCandidateUpdate(manifest([file("payload/app/src/main.ts")]), { ...baseline, coreVersion: "0.9.0" }), /minimum Core/);
  assert.throws(() => planCandidateUpdate(manifest([file("payload/app/src/main.ts")]), { ...baseline, artifactSha256: "invalid" }), /baseline/);
});
