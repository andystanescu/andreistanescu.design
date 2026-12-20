import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createCoreBaseline } from "../scripts/create-core-baseline.mjs";
import { signBaseline } from "../scripts/sign-core-baseline.mjs";
import { createUpdatePackage } from "../scripts/create-update-package.mjs";
import { assembleCandidate } from "../src/platform/updates/assembleCandidate.ts";

test("verified baseline and update assemble in memory without changing the originals", async () => {
  const dir = await mkdtemp(join(tmpdir(), "candidate-fixture-"));
  try {
    await mkdir(join(dir, "app", "src"), { recursive: true });
    await writeFile(join(dir, "app", "src", "example.ts"), "export const example = 1;");
    const keys = generateKeyPairSync("ed25519");
    const privateKey = keys.privateKey.export({ type: "pkcs8", format: "pem" });
    const publicKey = keys.publicKey.export({ type: "spki", format: "pem" });
    const baseline = await createCoreBaseline();
    const baselineEnvelope = signBaseline(baseline.archive, baseline.descriptor, privateKey);
    const update = await createUpdatePackage({ inputDir: dir, privateKey, packageUrl: "https://example.com/update.zip", metadata: { format: 1, version: "0.1.1", minimumCore: "0.1.0", minimumNode: "22.13.0", notes: [] } });
    const args = { baseline: baseline.archive, baselineEnvelope, baselineKey: publicKey, baselineHash: baseline.descriptor.artifactSha256, update: update.archive, updateKey: publicKey, nodeVersion: "22.13.0" };
    const candidate = assembleCandidate(args);
    assert.equal(candidate.files.get("site/src/example.ts").toString(), "export const example = 1;");
    assert.ok(candidate.files.has("site/package.json"));
    assert.equal(candidate.manifest.version, "0.1.1");
    assert.throws(() => assembleCandidate({ ...args, baselineHash: "0".repeat(64) }), /configured hash/);
    const tampered = Buffer.from(update.archive); tampered[40] ^= 1;
    assert.throws(() => assembleCandidate({ ...args, update: tampered }));
  } finally { await rm(dir, { recursive: true, force: true }); }
});
