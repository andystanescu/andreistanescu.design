import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, verify } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { verifyReleaseManifest } from "../src/platform/updates/releaseManifest.ts";

const metadata = { format: 1, version: "2.4.0", minimumNode: "22.13.0", minimumCore: "2.3.0", notes: ["Example release"] };

test("CLI produces a signed ZIP and descriptor that bind the exact files", async () => {
  const dir = await mkdtemp(join(tmpdir(), "conscept-update-"));
  try {
    const input = join(dir, "stage"), output = join(dir, "update.zip");
    await mkdir(join(input, "app"), { recursive: true });
    await writeFile(join(input, "app", "example.txt"), "A sample update\n");
    const { privateKey, publicKey } = generateKeyPairSync("ed25519");
    const key = join(dir, "signing.pem"), info = join(dir, "metadata.json");
    await writeFile(key, privateKey.export({ type: "pkcs8", format: "pem" }));
    await writeFile(info, JSON.stringify(metadata));
    execFileSync(process.execPath, ["scripts/create-update-package.mjs", input, info, key, "https://example.com/update.zip", output]);
    const archive = await readFile(output);
    const descriptor = JSON.parse(await readFile(`${output}.release.json`, "utf8"));
    const release = verifyReleaseManifest(descriptor, publicKey.export({ type: "spki", format: "pem" }));
    assert.equal(release.size, archive.length);
    assert.equal(release.sha256, createHash("sha256").update(archive).digest("hex"));
    assert.equal(archive.readUInt32LE(0), 0x04034b50);
    const nameLength = archive.readUInt16LE(26), length = archive.readUInt32LE(18);
    assert.equal(archive.subarray(30, 30 + nameLength).toString(), "manifest.json");
    const inner = JSON.parse(archive.subarray(30 + nameLength, 30 + nameLength + length).toString());
    const payload = Buffer.from(inner.payload, "base64url");
    assert.equal(verify(null, payload, publicKey, Buffer.from(inner.signature, "base64url")), true);
    const manifest = JSON.parse(payload.toString());
    assert.deepEqual(manifest.files, [{ path: "payload/app/example.txt", size: 16, sha256: createHash("sha256").update("A sample update\n").digest("hex") }]);
    const modified = Buffer.from(archive); modified[modified.length - 1] ^= 1;
    assert.notEqual(createHash("sha256").update(modified).digest("hex"), release.sha256);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("the packager rejects secret-like files and unknown root directories", async () => {
  const dir = await mkdtemp(join(tmpdir(), "conscept-update-"));
  try {
    const { createUpdatePackage } = await import("../scripts/create-update-package.mjs");
    const { privateKey } = generateKeyPairSync("ed25519");
    const args = { inputDir: dir, metadata, privateKey: privateKey.export({ type: "pkcs8", format: "pem" }), packageUrl: "https://example.com/update.zip" };
    await mkdir(join(dir, "app"));
    await writeFile(join(dir, "app", ".env.production"), "secret");
    await assert.rejects(createUpdatePackage(args), /Disallowed/);
    await rm(join(dir, "app", ".env.production"));
    await mkdir(join(dir, "data"));
    await assert.rejects(createUpdatePackage(args), /Disallowed/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
