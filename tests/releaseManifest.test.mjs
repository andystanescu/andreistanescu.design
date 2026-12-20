import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { compareReleaseVersions, verifyReleaseManifest } from "../src/platform/updates/releaseManifest.ts";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const trustedKey = publicKey.export({ type: "spki", format: "pem" });
const release = { version: "2.4.0", packageUrl: "https://updates.example.com/release.zip", sha256: "a".repeat(64), size: 100, notes: ["Example"] };
function envelope(value) {
  const bytes = Buffer.from(JSON.stringify(value));
  return { payload: bytes.toString("base64url"), signature: sign(null, bytes, privateKey).toString("base64url") };
}

test("signed release metadata is accepted and can be compared", () => {
  assert.deepEqual(verifyReleaseManifest(envelope(release), trustedKey), release);
  assert.equal(compareReleaseVersions("2.10.0", "2.9.9"), 1);
  assert.equal(compareReleaseVersions("2.4.0", "2.4.0"), 0);
});

test("tampered and malformed releases are rejected", () => {
  const signed = envelope(release);
  signed.payload = Buffer.from(JSON.stringify({ ...release, version: "99.0.0" })).toString("base64url");
  assert.throws(() => verifyReleaseManifest(signed, trustedKey));
  assert.throws(() => verifyReleaseManifest(envelope({ ...release, packageUrl: "http://example.com/update.zip" }), trustedKey));
  assert.throws(() => verifyReleaseManifest(envelope({ ...release, size: 50 * 1024 * 1024 + 1 }), trustedKey));
  assert.throws(() => compareReleaseVersions("2.4.0-beta", "2.4.0"));
});
