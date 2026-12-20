import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createUpdatePackage } from "../scripts/create-update-package.mjs";
import { validateUpdatePackage } from "../src/platform/updates/validateUpdatePackage.ts";
import { discardStagedUpdate, readStagedUpdate, readVerifiedStagedPackage, stageUpdate } from "../src/platform/updates/staging.ts";
import { validateUpload } from "../src/platform/updates/uploadValidation.ts";

test("staging retains one validated package, reviews it and discards its exact private file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "conscept-stage-")), db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  try {
    const input = join(dir, "input"), data = join(dir, "private"); await mkdir(join(input, "app"), { recursive: true }); await writeFile(join(input, "app", "sample.txt"), "sample");
    const keys = generateKeyPairSync("ed25519"), publicKey = keys.publicKey.export({ type: "spki", format: "pem" });
    const { archive } = await createUpdatePackage({ inputDir: input, privateKey: keys.privateKey.export({ type: "pkcs8", format: "pem" }), packageUrl: "https://example.com/update.zip", metadata: { format: 1, version: "1.1.0", minimumNode: "22.13.0", minimumCore: "1.0.0", notes: [] } });
    const options = { trustedKey: publicKey, currentVersion: "1.0.0", nodeVersion: "22.13.0" };
    const manifest = validateUpdatePackage(archive, options), staged = stageUpdate(db, data, archive, manifest);
    assert.deepEqual(await readFile(join(data, "update-staging", `${staged.id}.zip`)), archive);
    assert.equal(readStagedUpdate(db, data, options).files[0].path, "payload/app/sample.txt");
    assert.deepEqual(readVerifiedStagedPackage(db, data, staged.id, options).bytes, archive);
    assert.throws(() => readVerifiedStagedPackage(db, data, "0".repeat(32), options), /changed/);
    assert.throws(() => stageUpdate(db, data, archive, manifest), /already staged/);
    assert.throws(() => discardStagedUpdate(db, data, "0".repeat(32)), /changed/);
    assert.match(readStagedUpdate(db, data, { ...options, trustedKey: null }).error, /signing key/);
    await writeFile(join(data, "update-staging", `${staged.id}.zip`), "altered");
    assert.match(readStagedUpdate(db, data, options).error, /changed/);
    assert.throws(() => readVerifiedStagedPackage(db, data, staged.id, options), /changed/);
    discardStagedUpdate(db, data, staged.id);
    assert.equal(readStagedUpdate(db, data, options), null);
    await assert.rejects(readFile(join(data, "update-staging", `${staged.id}.zip`)), { code: "ENOENT" });
    assert.doesNotThrow(() => stageUpdate(db, data, archive, manifest));
  } finally { db.close(); await rm(dir, { recursive: true, force: true }); }
});

test("uploads stage only after validation and a second upload cannot replace the first", async () => {
  const dir = await mkdtemp(join(tmpdir(), "conscept-stage-upload-")), db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
  try {
    const input = join(dir, "input"), data = join(dir, "private"); await mkdir(join(input, "app"), { recursive: true }); await writeFile(join(input, "app", "sample.txt"), "sample");
    const keys = generateKeyPairSync("ed25519"), publicKey = keys.publicKey.export({ type: "spki", format: "pem" });
    const { archive } = await createUpdatePackage({ inputDir: input, privateKey: keys.privateKey.export({ type: "pkcs8", format: "pem" }), packageUrl: "https://example.com/update.zip", metadata: { format: 1, version: "1.1.0", minimumNode: "22.13.0", minimumCore: "1.0.0", notes: [] } });
    const options = { authorized: true, trustedKey: publicKey, currentVersion: "1.0.0", nodeVersion: "22.13.0", stagePackage: (bytes, manifest) => stageUpdate(db, data, bytes, manifest) };
    const request = (body) => new Request("http://localhost/api/admin/updates/validate", { method: "POST", headers: { "content-type": "application/zip" }, body });
    assert.equal((await validateUpload(request(Buffer.from("invalid")), options)).status, 400);
    assert.equal(readStagedUpdate(db, data, options), null);
    const first = await validateUpload(request(archive), options), body = await first.json();
    assert.equal(first.status, 200); assert.equal(body.staged.version, "1.1.0");
    assert.equal((await validateUpload(request(archive), options)).status, 409);
    assert.equal(readStagedUpdate(db, data, options).id, body.staged.id);
  } finally { db.close(); await rm(dir, { recursive: true, force: true }); }
});
