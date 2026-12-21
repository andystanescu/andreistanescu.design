import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createUpdatePackage } from "../scripts/create-update-package.mjs";
import { validateUpdatePackage } from "../src/platform/updates/validateUpdatePackage.ts";

async function sample() {
  const dir = await mkdtemp(join(tmpdir(), "conscept-validation-"));
  await mkdir(join(dir, "app"));
  await writeFile(join(dir, "app", "test.txt"), "example");
  const keys = generateKeyPairSync("ed25519");
  const result = await createUpdatePackage({ inputDir: dir, privateKey: keys.privateKey.export({ type: "pkcs8", format: "pem" }), packageUrl: "https://example.com/update.zip", metadata: { format: 2, version: "2.4.0", minimumNode: "22.13.0", minimumCore: "2.3.0", supportedCoreVersions: ["2.3.0", "2.3.1"], notes: [] } });
  await rm(dir, { recursive: true, force: true });
  return { ...result, trustedKey: keys.publicKey.export({ type: "spki", format: "pem" }) };
}
const options = (pkg) => ({ trustedKey: pkg.trustedKey, currentVersion: "2.3.1", nodeVersion: "22.13.0" });

test("valid signed upload and signed download are accepted without extraction", async () => {
  const pkg = await sample();
  const manifest = validateUpdatePackage(pkg.archive, options(pkg));
  assert.equal(manifest.version, "2.4.0");
  assert.equal(manifest.files[0].path, "payload/app/test.txt");
  assert.deepEqual(validateUpdatePackage(pkg.archive, { ...options(pkg), releaseEnvelope: pkg.release }), manifest);
  assert.deepEqual(manifest.supportedCoreVersions, ["2.3.0", "2.3.1"]);
  assert.equal(validateUpdatePackage(pkg.archive, { ...options(pkg), currentVersion: "2.3.0" }).version, "2.4.0");
  for (const currentVersion of ["2.3.2", "2.4.0"]) {
    assert.throws(() => validateUpdatePackage(pkg.archive, { ...options(pkg), currentVersion }), /does not support installed Core/);
  }
});

test("rejects wrong signing key, tampered content, descriptor and incompatible versions", async () => {
  const pkg = await sample();
  const other = generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "pem" });
  assert.throws(() => validateUpdatePackage(pkg.archive, { ...options(pkg), trustedKey: other }), /signature/);
  const corrupt = Buffer.from(pkg.archive); corrupt[corrupt.indexOf(Buffer.from("example"))] ^= 1;
  assert.throws(() => validateUpdatePackage(corrupt, options(pkg)), /checksum/);
  assert.throws(() => validateUpdatePackage(corrupt, { ...options(pkg), releaseEnvelope: pkg.release }), /descriptor/);
  assert.throws(() => validateUpdatePackage(pkg.archive, { ...options(pkg), releaseEnvelope: { ...pkg.release, signature: "A".repeat(86) } }), /signature/);
  assert.throws(() => validateUpdatePackage(pkg.archive, { ...options(pkg), currentVersion: "2.5.0" }), /rollback/);
  assert.throws(() => validateUpdatePackage(pkg.archive, { ...options(pkg), currentVersion: "2.2.0" }), /Core/);
  assert.throws(() => validateUpdatePackage(pkg.archive, { ...options(pkg), nodeVersion: "22.12.0" }), /Node/);
});

test("rejects traversal, unsupported compression, symlinks and appended bytes", async () => {
  const pkg = await sample();
  const path = Buffer.from("payload/app/test.txt"), evil = Buffer.from("payload/../test.txt ");
  const traversal = Buffer.from(pkg.archive);
  for (let offset = traversal.indexOf(path); offset !== -1; offset = traversal.indexOf(path, offset + path.length)) evil.copy(traversal, offset);
  assert.throws(() => validateUpdatePackage(traversal, options(pkg)), /path/);
  const compressed = Buffer.from(pkg.archive); const central = compressed.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])); compressed.writeUInt16LE(8, central + 10);
  assert.throws(() => validateUpdatePackage(compressed, options(pkg)), /Unsupported/);
  const symlink = Buffer.from(pkg.archive); symlink.writeUInt16LE(0x0314, central + 4); symlink.writeUInt32LE((0xa000 << 16) >>> 0, central + 38);
  assert.throws(() => validateUpdatePackage(symlink, options(pkg)), /Links/);
  assert.throws(() => validateUpdatePackage(Buffer.concat([pkg.archive, Buffer.from("extra")]), options(pkg)), /ZIP/);
});
