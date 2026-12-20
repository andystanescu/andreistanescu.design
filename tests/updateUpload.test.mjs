import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createUpdatePackage } from "../scripts/create-update-package.mjs";
import { trustedUpdateKey, validateUpload } from "../src/platform/updates/uploadValidation.ts";

const keyPair = generateKeyPairSync("ed25519");
const publicKey = keyPair.publicKey.export({ type: "spki", format: "pem" });
const options = { authorized: true, trustedKey: publicKey, currentVersion: "1.0.0", nodeVersion: "22.13.0" };
const request = (body, headers = {}) => new Request("http://localhost/api/admin/updates/validate", { method: "POST", headers: { "content-type": "application/zip", ...headers }, body });

test("signed package uploads are validated, while tampered packages fail", async () => {
  const dir = await mkdtemp(join(tmpdir(), "conscept-upload-"));
  try {
    await mkdir(join(dir, "app")); await writeFile(join(dir, "app", "sample.txt"), "sample file");
    const { archive } = await createUpdatePackage({ inputDir: dir, privateKey: keyPair.privateKey.export({ type: "pkcs8", format: "pem" }), packageUrl: "https://example.com/update.zip", metadata: { format: 1, version: "1.1.0", minimumNode: "22.13.0", minimumCore: "1.0.0", notes: [] } });
    const valid = await validateUpload(request(archive), options);
    assert.equal(valid.status, 200); assert.deepEqual(await valid.json(), { version: "1.1.0", fileCount: 1, minimumCore: "1.0.0", minimumNode: "22.13.0" });
    const corrupted = Buffer.from(archive); corrupted[corrupted.indexOf(Buffer.from("sample file"))] ^= 1;
    const invalid = await validateUpload(request(corrupted), options);
    assert.equal(invalid.status, 400); assert.match((await invalid.json()).error, /checksum/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("authentication, key configuration, origin, type and size are enforced", async () => {
  assert.equal(trustedUpdateKey(publicKey.replace(/\n/g, "\\n")), publicKey.trim());
  assert.equal(trustedUpdateKey("not a key"), null);
  assert.equal((await validateUpload(request("x"), { ...options, authorized: false })).status, 401);
  assert.equal((await validateUpload(request("x"), { ...options, trustedKey: null })).status, 503);
  assert.equal((await validateUpload(request("x", { "sec-fetch-site": "cross-site" }), options)).status, 403);
  assert.equal((await validateUpload(request("x", { "content-type": "text/plain" }), options)).status, 415);
  assert.equal((await validateUpload(request("x", { "content-length": String(50 * 1024 * 1024 + 1) }), options)).status, 413);
  const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(50 * 1024 * 1024 + 1)); controller.close(); } });
  const streaming = new Request("http://localhost/api/admin/updates/validate", { method: "POST", headers: { "content-type": "application/zip" }, body: stream, duplex: "half" });
  assert.equal((await validateUpload(streaming, options)).status, 413);
});
