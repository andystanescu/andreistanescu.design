import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { createCoreBaseline } from "../scripts/create-core-baseline.mjs";
import { signBaseline } from "../scripts/sign-core-baseline.mjs";
import { verifySignedBaseline } from "../src/platform/updates/baselineSignature.ts";

test("signed baseline binds version, extension composition and exact archive bytes", async () => {
  const baseline = await createCoreBaseline(), keys = generateKeyPairSync("ed25519");
  const privateKey = keys.privateKey.export({ type: "pkcs8", format: "pem" }), publicKey = keys.publicKey.export({ type: "spki", format: "pem" });
  const envelope = signBaseline(baseline.archive, baseline.descriptor, privateKey);
  assert.deepEqual(verifySignedBaseline(baseline.archive, envelope, publicKey), baseline.descriptor);
  const modified = Buffer.from(baseline.archive); modified[100] ^= 1;
  assert.throws(() => verifySignedBaseline(modified, envelope, publicKey), /does not match/);
  assert.throws(() => signBaseline(modified, baseline.descriptor, privateKey), /does not match/);
  const other = generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "pem" });
  assert.throws(() => verifySignedBaseline(baseline.archive, envelope, other), /signature/);
  const payload = JSON.parse(Buffer.from(envelope.payload, "base64url").toString());
  payload.extensions = ["services"];
  assert.throws(() => verifySignedBaseline(baseline.archive, { ...envelope, payload: Buffer.from(JSON.stringify(payload)).toString("base64url") }, publicKey), /signature/);
  const unsupported = Buffer.from(JSON.stringify(payload));
  assert.throws(() => verifySignedBaseline(baseline.archive, { payload: unsupported.toString("base64url"), signature: sign(null, unsupported, keys.privateKey).toString("base64url") }, publicKey), /descriptor/);
  payload.kind = "update-package";
  const forged = Buffer.from(JSON.stringify(payload));
  assert.throws(() => verifySignedBaseline(baseline.archive, { payload: forged.toString("base64url"), signature: sign(null, forged, keys.privateKey).toString("base64url") }, publicKey), /descriptor/);
});
