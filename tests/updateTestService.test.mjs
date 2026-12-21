import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createCoreBaseline } from "../scripts/create-core-baseline.mjs";
import { signBaseline } from "../scripts/sign-core-baseline.mjs";
import { createUpdatePackage } from "../scripts/create-update-package.mjs";
import { createTestService } from "../src/platform/updates/testService.ts";
import { refreshTestJob, submitTestJob, testServiceConfiguration } from "../src/platform/updates/testServiceClient.ts";
import { createRenderUpdateRunner } from "../scripts/render-update-runner.mjs";

test("authenticated handoff verifies both artifacts and records an honest job result", async () => {
  const dir = await mkdtemp(join(tmpdir(), "conscept-service-")), db = new DatabaseSync(":memory:");
  try {
    await mkdir(join(dir, "app", "src"), { recursive: true }); await writeFile(join(dir, "app", "src", "example.ts"), "export const example = 1;");
    const keys = generateKeyPairSync("ed25519"), privateKey = keys.privateKey.export({ type: "pkcs8", format: "pem" }), publicKey = keys.publicKey.export({ type: "spki", format: "pem" });
    const baseline = await createCoreBaseline(), baselineEnvelope = signBaseline(baseline.archive, baseline.descriptor, privateKey);
    const update = await createUpdatePackage({ inputDir: dir, privateKey, packageUrl: "https://example.com/update.zip", metadata: { format: 2, version: "0.1.1", minimumCore: "0.0.9", supportedCoreVersions: ["0.0.9", "0.1.0"], minimumNode: "22.13.0", notes: [] } });
    const token = "a".repeat(40), baselineHash = baseline.descriptor.artifactSha256, updateSha = createHash("sha256").update(update.archive).digest("hex");
    const service = createTestService({ db, token, baseline: baseline.archive, baselineEnvelope, baselineKey: publicKey, updateKey: publicKey, baselineHash, nodeVersion: "22.13.0" });
    assert.equal((await service(new Request("https://test.example/jobs/" + "a".repeat(32)))).status, 401);
    const config = testServiceConfiguration({ UPDATE_TEST_SERVICE_URL: "https://test.example", UPDATE_TEST_SERVICE_TOKEN: token, UPDATE_TEST_BASELINE_SHA256: baselineHash });
    assert.ok(config);
    const job = await submitTestJob(config, { bytes: update.archive, sha256: updateSha, version: "0.1.1", baselineVersion: "0.1.0" }, (url, init) => service(new Request(url, init)));
    assert.equal(job.status, "failed"); assert.match(job.message, /No build/);
    assert.equal(job.updateSha256, updateSha); assert.equal(job.baselineSha256, baselineHash);
    const saved = await service(new Request(`https://test.example/jobs/${job.id}`, { headers: { authorization: `Bearer ${token}` } }));
    assert.deepEqual(await saved.json(), job);
    const badHash = await service(new Request("https://test.example/jobs", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/zip", "x-job-id": "b".repeat(32), "x-update-sha256": "0".repeat(64), "x-baseline-sha256": baselineHash }, body: update.archive }));
    assert.equal(badHash.status, 400);
    assert.throws(() => createTestService({ db, token, baseline: baseline.archive, baselineEnvelope, baselineKey: publicKey, updateKey: publicKey, baselineHash: "0".repeat(64), nodeVersion: "22.13.0" }), /pinned/);
    const remoteRunner = process.env.UPDATE_TEST_RENDER_CLI ? createRenderUpdateRunner({
      cli: process.env.UPDATE_TEST_RENDER_CLI,
      group: process.env.UPDATE_TEST_RENDER_GROUP,
      image: process.env.UPDATE_TEST_RENDER_IMAGE,
    }) : null;
    let finish;
    let resolvedArchive = baseline.archive;
    let resolvedHash = baselineHash;
    let resolvedEnvelope = baselineEnvelope;
    const pending = new Promise((resolve) => { finish = resolve; });
    const runningService = createTestService({
      db, token, baselineKey: publicKey, updateKey: publicKey,
      resolveBaseline: async (version) => version === "0.1.0" ? { baseline: resolvedArchive, baselineEnvelope: resolvedEnvelope, baselineHash: resolvedHash } : null,
      nodeVersion: "22.13.0",
      run: async (candidate) => {
        assert.equal(candidate.files.get("site/src/example.ts").toString(), "export const example = 1;");
        return remoteRunner ? remoteRunner(candidate) : pending;
      },
    });
    const fetchJob = (url, init) => runningService(new Request(url, init));
    const automaticConfig = testServiceConfiguration({ UPDATE_TEST_SERVICE_URL: "https://test.example", UPDATE_TEST_SERVICE_TOKEN: token });
    assert.ok(automaticConfig);
    await assert.rejects(submitTestJob(automaticConfig, { bytes: update.archive, sha256: updateSha, version: "0.1.1", baselineVersion: "0.0.9" }, fetchJob), /No approved build/);
    await assert.rejects(submitTestJob(automaticConfig, { bytes: update.archive, sha256: updateSha, version: "0.1.1", baselineVersion: "0.1.1" }, fetchJob), /rejected/);
    resolvedEnvelope = signBaseline(baseline.archive, { ...baseline.descriptor, coreVersion: "0.1.1" }, privateKey);
    await assert.rejects(submitTestJob(automaticConfig, { bytes: update.archive, sha256: updateSha, version: "0.1.1", baselineVersion: "0.1.0" }, fetchJob), /rejected/);
    resolvedEnvelope = baselineEnvelope;
    const running = await submitTestJob(automaticConfig, { bytes: update.archive, sha256: updateSha, version: "0.1.1", baselineVersion: "0.1.0" }, fetchJob);
    assert.equal(running.status, "running");
    assert.equal(running.baselineSha256, baselineHash);
    assert.equal((await refreshTestJob(config, running, fetchJob)).status, "running");
    finish({ passed: true, message: "Clean database build passed." });
    let state = running;
    const deadline = Date.now() + (remoteRunner ? 780_000 : 1000);
    while (state.status === "running" && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, remoteRunner ? 2000 : 10));
      state = await refreshTestJob(config, state, fetchJob);
    }
    assert.equal(state.status, "passed", state.message);
    resolvedArchive = Buffer.concat([baseline.archive, Buffer.from("replacement")]);
    resolvedHash = createHash("sha256").update(resolvedArchive).digest("hex");
    resolvedEnvelope = signBaseline(resolvedArchive, { ...baseline.descriptor, artifactSha256: resolvedHash }, privateKey);
    await assert.rejects(submitTestJob(automaticConfig, { bytes: update.archive, sha256: updateSha, version: "0.1.1", baselineVersion: "0.1.0" }, async (url, init) => {
      const response = await fetchJob(url, init);
      assert.equal(response.status, 503);
      return response;
    }), /rejected/);
  } finally { db.close(); await rm(dir, { recursive: true, force: true }); }
});

test("service configuration requires HTTPS and rejects redirects or mismatched job responses", async () => {
  const token = "b".repeat(40), hash = "a".repeat(64);
  assert.equal(testServiceConfiguration({ UPDATE_TEST_SERVICE_URL: "http://example.com", UPDATE_TEST_SERVICE_TOKEN: token, UPDATE_TEST_BASELINE_SHA256: hash }), null);
  const config = testServiceConfiguration({ UPDATE_TEST_SERVICE_URL: "https://example.com", UPDATE_TEST_SERVICE_TOKEN: token, UPDATE_TEST_BASELINE_SHA256: hash });
  await assert.rejects(submitTestJob(config, { bytes: Buffer.from("x"), sha256: hash, version: "1.0.0", baselineVersion: "1.0.0" }, async () => Response.json({ id: "incorrect", status: "failed" })), /unverified/);
});
